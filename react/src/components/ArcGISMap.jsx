import React, { useEffect, useRef, useState } from 'react';
import Map from '@arcgis/core/Map';
import SceneView from '@arcgis/core/views/SceneView';
import GraphicsLayer from '@arcgis/core/layers/GraphicsLayer';
import Sketch from '@arcgis/core/widgets/Sketch';
import {
    Square, Pyramid, MousePointer2, Pencil, Trash2,
    Undo2, Redo2, Scaling, RotateCcw, Ruler,
    MessageSquare, Zap, Building, Trees, Box
} from 'lucide-react';
import Graphic from '@arcgis/core/Graphic';
import esriConfig from "@arcgis/core/config";
import { validateGeoJSON, formatGeoJSONForBackend } from '../utils/geojson_validator';
import './ArcGISMap.css';

/**
 * ArcGISMap - Unified 3D Urban Viewer (Giraffe-style)
 * Replaces Three.js with a fully integrated 3D GIS environment.
 */
const ArcGISMap = ({
    selectedNode, onSelectNode, projectData,
    hoveredNodeUid, filterCriteria, onHoverNode,
    visibilityMap, onAddNode, onUpdateNode, onDeleteNode,
    rpc, tempLayers, onLODChange, selectionSource
}) => {
    const mapDiv = useRef(null);
    const [view, setView] = useState(null);
    const [graphicsLayer, setGraphicsLayer] = useState(null);
    const [activeTool, setActiveTool] = useState(null);
    const [currentLod, setCurrentLod] = useState('medium');
    const sketchRef = useRef(null);

    // Determine LOD based on zoom level
    const determineLOD = (zoom) => {
        if (zoom < 14) return 'low';
        if (zoom > 17) return 'high';
        return 'medium';
    };

    useEffect(() => {
        if (mapDiv.current) {
            // Configuration
            // esriConfig.apiKey = "YOUR_API_KEY";

            const layer = new GraphicsLayer({
                title: "Urban Elements",
                elevationInfo: { mode: "on-the-ground" }
            });
            setGraphicsLayer(layer);

            const map = new Map({
                basemap: "osm", // Consistent ID
                ground: "world-elevation",
                layers: [layer]
            });

            const sceneView = new SceneView({
                container: mapDiv.current,
                map: map,
                camera: {
                    position: [55.27, 25.18, 1500], // Center on project (Dubai mock)
                    tilt: 45,
                    heading: 0
                },
                environment: {
                    lighting: {
                        directShadowsEnabled: true,
                        date: new Date("Sun Jul 15 2023 11:00:00 GMT+0400")
                    },
                    atmosphere: { quality: "high" }
                }
            });

            // UI components
            sceneView.ui.components = ["attribution", "zoom", "compass", "navigation-toggle"];

            // Professional Sketch Widget (UI Hidden, triggered by custom toolbar)
            const sketch = new Sketch({
                view: sceneView,
                layer: layer,
                creationMode: "continuous", // Allow multiple blocks without re-clicking
                visibleElements: {
                    createTools: { point: true, polyline: true, polygon: true, rectangle: true, circle: true },
                    settingsMenu: false,
                    undoRedoMenu: false,
                    selectionTools: { "lasso-selection": false, "rectangle-selection": false },
                },
                // 🦒 professional 3D Drawing Symbols
                polygonSymbol: {
                    type: "polygon-3d",
                    symbolLayers: [{
                        type: "extrude",
                        size: 15, // Default 15m height for new sketches
                        material: { color: [237, 70, 44, 0.8] }, // Giraffe Orange
                        edges: {
                            type: "solid",
                            color: [255, 255, 255, 0.4],
                            size: 1
                        }
                    }]
                },
                snappingOptions: {
                    enabled: true,
                    featureSources: [{ layer: layer, enabled: true }]
                }
            });

            sceneView.ui.add(sketch, "top-right");
            sketchRef.current = sketch;

            // Hover handling (Pointer Move)
            sceneView.on("pointer-move", async (event) => {
                const response = await sceneView.hitTest(event);
                if (response.results.length > 0) {
                    const graphicResult = response.results.find(r => r.graphic.layer === layer);
                    if (graphicResult && onHoverNode) {
                        onHoverNode(graphicResult.graphic.attributes.uid);
                    }
                } else {
                    if (onHoverNode) onHoverNode(null);
                }
            });

            // Selection handling
            sceneView.on("click", async (event) => {
                const response = await sceneView.hitTest(event);
                if (response.results.length > 0) {
                    const graphicResult = response.results.find(r => r.graphic.layer === layer);
                    if (graphicResult && onSelectNode) {
                        onSelectNode(graphicResult.graphic.attributes);
                    }
                } else {
                    if (onSelectNode) onSelectNode(null);
                }
            });

            // Events - with GeoJSON Validation
            sketch.on("create", (event) => {
                console.log("Sketch Create Event:", event.state, event.tool, event.graphic?.geometry?.type);
                
                if (event.state === "complete") {
                    const graphic = event.graphic;
                    const geometry = graphic.geometry;
                    
                    console.log("Geometry type:", geometry.type);
                    if (!graphic || !geometry) return;

                    try {
                        // Convert Esri Geometry to GeoJSON
                        const esriGeometry = graphic.geometry.toJSON();
                        
                        // Helper function to convert Web Mercator to WGS84
                        const webMercatorToWGS84 = (x, y) => {
                            const lon = (x / 20037508.34) * 180;
                            let lat = (y / 20037508.34) * 180;
                            lat = (Math.atan(Math.exp(lat * (Math.PI / 180))) * 360 / Math.PI) - 90;
                            return [lon, lat];
                        };
                        
                        // Helper to convert coordinate arrays
                        const convertCoordinates = (coords) => {
                            if (typeof coords[0] === 'number') {
                                // Single coordinate pair
                                return webMercatorToWGS84(coords[0], coords[1]);
                            } else {
                                // Array of coordinates (recursively handle rings/paths)
                                return coords.map(convertCoordinates);
                            }
                        };
                        
                        // Esri geometry objects don't have a 'type' field like GeoJSON
                        // We need to convert them properly and transform coordinates
                        let geojson;
                        if (graphic.geometry.type === 'polygon') {
                            geojson = {
                                type: 'Polygon',
                                coordinates: convertCoordinates(esriGeometry.rings)
                            };
                        } else if (graphic.geometry.type === 'polyline') {
                            geojson = {
                                type: 'LineString',
                                coordinates: convertCoordinates(esriGeometry.paths[0] || [])
                            };
                        } else if (graphic.geometry.type === 'point') {
                            const [lon, lat] = webMercatorToWGS84(esriGeometry.x, esriGeometry.y);
                            geojson = {
                                type: 'Point',
                                coordinates: [lon, lat]
                            };
                        } else {
                            throw new Error(`Unsupported geometry type: ${graphic.geometry.type}`);
                        }
                        
                        console.log('Converted GeoJSON:', geojson);
                        
                        // Validate GeoJSON geometry
                        const validation = validateGeoJSON(geojson);
                        
                        if (!validation.valid) {
                            console.error('Invalid GeoJSON:', validation.errors);
                            // Show user-friendly error
                            alert(`Invalid geometry: ${validation.errors.join(', ')}`);
                            // Remove invalid graphic
                            layer.remove(graphic);
                            return;
                        }

                        // Show warnings if any
                        if (validation.warnings.length > 0) {
                            console.warn('GeoJSON warnings:', validation.warnings);
                        }

                        // Format for backend (simplified - direct Building creation)
                        const { geojson_object } = formatGeoJSONForBackend(geojson, 'New Building');

                        const newBuilding = {
                            name: "New Building",
                            geojson: geojson_object,
                            floors_number: 11.0,
                            floor_to_floor_height: 4.0
                        };

                        console.log("Adding new building node:", newBuilding);
                        if (onAddNode) {
                            console.log("Invoking onAddNode prop");
                            onAddNode(newBuilding);
                        } else {
                            console.error("onAddNode prop is missing!");
                        }
                    } catch (error) {
                        console.error('Geometry validation error:', error);
                        alert(`Error: ${error.message}`);
                        layer.remove(graphic);
                    }
                }
            });

            sketch.on("update", (event) => {
                if (event.state === "complete" || event.state === "active") {
                    event.graphics.forEach(g => {
                        const uid = g.attributes?.uid;
                        if (uid && onUpdateNode && g.geometry) {
                            try {
                                // Helper function to convert Web Mercator to WGS84
                                const webMercatorToWGS84 = (x, y) => {
                                    const lon = (x / 20037508.34) * 180;
                                    let lat = (y / 20037508.34) * 180;
                                    lat = (Math.atan(Math.exp(lat * (Math.PI / 180))) * 360 / Math.PI) - 90;
                                    return [lon, lat];
                                };
                                
                                const convertCoordinates = (coords) => {
                                    if (typeof coords[0] === 'number') {
                                        return webMercatorToWGS84(coords[0], coords[1]);
                                    } else {
                                        return coords.map(convertCoordinates);
                                    }
                                };
                                
                                // Convert Esri to GeoJSON with coordinate transformation
                                const esriGeometry = g.geometry.toJSON();
                                let geojson;
                                
                                if (g.geometry.type === 'polygon') {
                                    geojson = {
                                        type: 'Polygon',
                                        coordinates: convertCoordinates(esriGeometry.rings)
                                    };
                                } else if (g.geometry.type === 'polyline') {
                                    geojson = {
                                        type: 'LineString',
                                        coordinates: convertCoordinates(esriGeometry.paths[0] || [])
                                    };
                                } else if (g.geometry.type === 'point') {
                                    const [lon, lat] = webMercatorToWGS84(esriGeometry.x, esriGeometry.y);
                                    geojson = {
                                        type: 'Point',
                                        coordinates: [lon, lat]
                                    };
                                }
                                
                                if (geojson) {
                                    const { geojson_object } = formatGeoJSONForBackend(geojson, 'Building');
                                    onUpdateNode(uid, { geometry: geojson_object });
                                }
                            } catch (error) {
                                console.error('Update geometry conversion error:', error);
                            }
                        }
                    });
                }
            });

            sketch.on("delete", (event) => {
                event.graphics.forEach(g => {
                    const uid = g.attributes?.uid;
                    if (uid && onDeleteNode) onDeleteNode(uid);
                });
            });

            // Register Map-specific RPC methods (🦒 SDK Patterns)
            if (rpc) {
                const ORIGIN = [55.27, 25.20]; // Project Origin
                const M_PER_DEG_LAT = 111320;
                const M_PER_DEG_LON = 111320 * Math.cos(ORIGIN[1] * Math.PI / 180);

                rpc.register('toProjected', (features) => {
                    return {
                        ...features,
                        features: features.map(f => ({
                            ...f,
                            geometry: {
                                ...f.geometry,
                                rings: f.geometry.rings.map(ring =>
                                    ring.map(p => [
                                        (p[0] - ORIGIN[0]) * M_PER_DEG_LON,
                                        (p[1] - ORIGIN[1]) * M_PER_DEG_LAT
                                    ])
                                )
                            }
                        }))
                    };
                });

                rpc.register('fromProjected', (features) => {
                    return {
                        ...features,
                        features: features.map(f => ({
                            ...f,
                            geometry: {
                                ...f.geometry,
                                rings: f.geometry.rings.map(ring =>
                                    ring.map(p => [
                                        p[0] / M_PER_DEG_LON + ORIGIN[0],
                                        p[1] / M_PER_DEG_LAT + ORIGIN[1]
                                    ])
                                )
                            }
                        }))
                    };
                });
            }

            setView(sceneView);

            return () => {
                if (sceneView) sceneView.destroy();
            };
        }
    }, []);

    // Watch zoom level and update LOD
    useEffect(() => {
        if (!view) return;

        // Initialize with current zoom
        const initialZoom = view.zoom;
        const initialLod = determineLOD(initialZoom);
        setCurrentLod(initialLod);
        console.log(`📍 Initial LOD: ${initialLod} (zoom: ${initialZoom})`);

        // Watch for zoom changes
        const watchHandle = view.watch('zoom', (newZoom) => {
            const newLod = determineLOD(newZoom);
            if (newLod !== currentLod) {
                console.log(`🔄 LOD changed: ${currentLod} → ${newLod} (zoom: ${newZoom})`);
                setCurrentLod(newLod);
                
                // Notify parent component if callback provided
                if (onLODChange) {
                    onLODChange(newLod, newZoom);
                }
            }
        });

        return () => watchHandle.remove();
    }, [view, currentLod, onLODChange]);

    // Sync Data to 3D Scene (Simplified - flat building list)
    useEffect(() => {
        if (!graphicsLayer || !projectData) return;

        graphicsLayer.removeAll();

        // projectData is now an array of buildings, not a hierarchical structure
        const buildings = Array.isArray(projectData) ? projectData : [projectData];

        // Helper: Convert Base64 to Blob
        const base64ToBlob = (base64, mimeType = 'model/gltf-binary') => {
            try {
                const byteCharacters = atob(base64);
                const byteNumbers = new Array(byteCharacters.length);
                for (let i = 0; i < byteCharacters.length; i++) {
                    byteNumbers[i] = byteCharacters.charCodeAt(i);
                }
                const byteArray = new Uint8Array(byteNumbers);
                return new Blob([byteArray], { type: mimeType });
            } catch (e) {
                console.error("Failed to convert base64 to blob", e);
                return null;
            }
        };

        const objectUrls = []; // Track for cleanup

        buildings.forEach(building => {
            // Calculate height from building parameters
            const height = (building.floors_number || 11) * (building.floor_to_floor_height || 4.0);
            const baseColor = "#3483fa"; // Giraffe Blue

            let opacity = 1.0;
            let isFilteredMatch = true;

            if (visibilityMap?.[building.uid] === false) {
                opacity = 0;
            }

            let geometry = building.geojson;
            let isGlb = false;
            let symbol = null;
            let graphicGeometry = null;

            // 1. Check for GLB Geometry (Priority)
            if (building.glb_geometry) {
                console.log(`Rendering GLB for building ${building.uid || building.name}`);
                const blob = base64ToBlob(building.glb_geometry);
                if (blob) {
                    console.log("Created blob from base64 GLB");
                    const url = URL.createObjectURL(blob);
                    objectUrls.push(url);
                    isGlb = true;

                    // Calculate centroid for placement
                    // Simple centroid calculation from Polygon rings
                    let centroid = null;
                    if (building.geojson && building.geojson.type === 'Polygon') {
                         const rings = building.geojson.coordinates[0];
                         let x = 0, y = 0;
                         rings.forEach(p => { x += p[0]; y += p[1]; });
                         centroid = [x / rings.length, y / rings.length];
                    } else if (building.geojson && building.geojson.features) {
                        // Handle FeatureCollection
                         const rings = building.geojson.features[0].geometry.coordinates[0];
                         let x = 0, y = 0;
                         rings.forEach(p => { x += p[0]; y += p[1]; });
                         centroid = [x / rings.length, y / rings.length];
                    }

                    if (centroid) {
                         graphicGeometry = {
                            type: "point",
                            longitude: centroid[0],
                            latitude: centroid[1],
                            spatialReference: { wkid: 4326 }
                        };

                        symbol = {
                            type: "point-3d",
                            symbolLayers: [{
                                type: "object",
                                resource: { href: url },
                                height: height, // Optional: Scale model if needed, or rely on GLB size
                                material: { color: baseColor }
                            }]
                        };
                    }
                }
            }

            // 2. Fallback to Extruded Polygon
            if (!isGlb) {
                if (!geometry) {
                    // Default geometry if none provided
                    const deltaX = (Math.random() - 0.5) * 0.003;
                    const deltaY = (Math.random() - 0.5) * 0.003;
                    const baseLon = 55.27 + deltaX;
                    const baseLat = 25.20 + deltaY;
                    const size = 0.0003;

                    geometry = {
                        type: "polygon",
                        rings: [[
                            [baseLon, baseLat],
                            [baseLon + size, baseLat],
                            [baseLon + size, baseLat + size],
                            [baseLon, baseLat + size],
                            [baseLon, baseLat]
                        ]],
                        spatialReference: { wkid: 4326 }
                    };
                } else {
                    // Normalize GeoJSON
                    let normalizedGeom = geometry;
                    if (geometry.type === 'FeatureCollection' && geometry.features?.length > 0) {
                        normalizedGeom = geometry.features[0].geometry;
                    } else if (geometry.type === 'Feature') {
                        normalizedGeom = geometry.geometry;
                    }

                    if (normalizedGeom && normalizedGeom.coordinates) {
                        const type = normalizedGeom.type?.toLowerCase();
                        if (type === 'polygon' || type === 'multipolygon') {
                            geometry = {
                                type: "polygon",
                                rings: type === 'polygon' ? normalizedGeom.coordinates : normalizedGeom.coordinates[0],
                                spatialReference: { wkid: 4326 }
                            };
                        }
                    } else if (geometry.rings || geometry.paths || (geometry.x && geometry.y)) {
                        if (!geometry.spatialReference) {
                            geometry.spatialReference = { wkid: 4326 };
                        }
                    }
                }
                
                graphicGeometry = geometry;
                symbol = {
                    type: "polygon-3d",
                    symbolLayers: [{
                        type: "extrude",
                        size: height,
                        material: {
                            color: baseColor,
                            transparency: (1 - opacity) * 100
                        }
                    }]
                };
            }

            const graphic = new Graphic({
                geometry: graphicGeometry,
                symbol: symbol,
                attributes: { ...building, isFilteredMatch }
            });

            graphicsLayer.add(graphic);
        });

        // Cleanup function to revoke ObjectURLs
        return () => {
            objectUrls.forEach(url => URL.revokeObjectURL(url));
        };
    }, [projectData, graphicsLayer, filterCriteria, visibilityMap]);

    // Handle Temp Layers (🦒 SDK pattern)
    useEffect(() => {
        if (!graphicsLayer || !tempLayers) return;

        Object.entries(tempLayers).forEach(([name, data]) => {
            console.log(`Rendering temp layer: ${name}`);
            // Logic to render data collection
        });
    }, [tempLayers, graphicsLayer]);

    // Highlighting selection and hover
    useEffect(() => {
        if (!graphicsLayer) return;

        graphicsLayer.graphics.forEach(g => {
            const isSelected = selectedNode && g.attributes?.uid === selectedNode.uid;
            const isHovered = hoveredNodeUid && g.attributes?.uid === hoveredNodeUid;
            const opacity = g.attributes?.isFilteredMatch === false ? 0.15 : 1.0;
            const isVisible = visibilityMap?.[g.attributes?.uid] !== false;

            if (isSelected || isHovered) {
                // Highlight
                if (g.symbol && g.symbol.symbolLayers) {
                    const layers = g.symbol.symbolLayers.clone();
                    const highlightColor = isSelected ? [255, 100, 0, 0.9] : [255, 200, 0, 0.7];
                    layers.getItemAt(0).material.color = highlightColor;
                    g.symbol = { type: "polygon-3d", symbolLayers: layers };
                }
            } else {
                // Restore original color
                const color = g.attributes?.effective_properties?.color || "#3483fa"; // Giraffe Blue
                if (g.symbol && g.symbol.symbolLayers) {
                    const layers = g.symbol.symbolLayers.clone();
                    layers.getItemAt(0).material.color = color;
                    layers.getItemAt(0).material.transparency = isVisible ? (1 - opacity) * 100 : 100;
                    g.symbol = { type: "polygon-3d", symbolLayers: layers };
                }
            }
        });
    }, [selectedNode, hoveredNodeUid, graphicsLayer]);
    
    // 🦒 Zoom to selection logic (triggered from Tree)
    useEffect(() => {
        if (!view || !graphicsLayer || !selectionSource.timestamp || !selectedNode) return;

        // Give local updates a moment to catch up
        const zoom = async () => {
            // Priority 1: Find matching graphic in scene
            const graphic = graphicsLayer.graphics.toArray().find(g => g.attributes?.uid === selectedNode.uid);
            
            if (graphic) {
                console.log(`🔍 Zooming to graphic: ${selectedNode.uid}`);
                await view.goTo({
                    target: graphic.geometry,
                    tilt: 45
                }, {
                    duration: 1000,
                    easing: "ease-in-out"
                });
            } else if (selectedNode.geometry) {
                // Priority 2: Zoom to geometry if graphic not yet in layer
                console.log(`🌐 Zooming to geometry for: ${selectedNode.uid}`);
                await view.goTo({
                    target: selectedNode.geometry,
                    tilt: 45
                }, {
                    duration: 1000,
                    easing: "ease-in-out"
                });
            }
        };

        zoom();
    }, [selectionSource.timestamp, view, graphicsLayer]);

    const startSketch = (tool) => {
        if (sketchRef.current) {
            setActiveTool(tool);
            sketchRef.current.create(tool);
        }
    };

    // Watch for sketch tool completion to reset active state
    useEffect(() => {
        if (!sketchRef.current) return;
        const handle = sketchRef.current.on(["create", "update"], (event) => {
            if (event.state === "complete" || event.state === "cancel") {
                setActiveTool(null);
            }
        });
        return () => handle.remove();
    }, [sketchRef.current]);

    const undo = () => sketchRef.current?.undo();
    const redo = () => sketchRef.current?.redo();
    const deleteSelected = () => {
        if (sketchRef.current?.updateGraphics.length > 0) {
            const graphicsToDelete = sketchRef.current.updateGraphics.toArray();
            if (onDeleteNode) {
                graphicsToDelete.forEach(g => {
                    if (g.attributes?.uid) onDeleteNode(g.attributes.uid);
                });
            }
            graphicsLayer.removeMany(graphicsToDelete);
            sketchRef.current.cancel();
        }
    };

    return (
        <div className="map-component">
            <div className="map-view" ref={mapDiv} style={{ height: "100%", width: "100%" }}></div>

            {/* 🏗️ Unified Giraffe Drawing Toolbar */}
            <div className="map-toolbar-container">
                <div className="map-toolbar">
                    {/* Geometry Group */}
                    <div className="toolbar-group">
                        <button 
                            type="button" 
                            className={`toolbar-btn ${activeTool === 'polygon' ? 'active' : ''}`} 
                            onClick={() => startSketch("polygon")} 
                            title="Draw Building (Polygon)"
                        >
                            <Building size={18} />
                        </button>
                        <button 
                            type="button" 
                            className={`toolbar-btn ${activeTool === 'trees' ? 'active' : ''}`} 
                            onClick={() => startSketch("polygon")} 
                            title="Site Elements"
                        >
                            <Trees size={18} />
                        </button>
                        <button 
                            type="button" 
                            className={`toolbar-btn ${activeTool === 'box' ? 'active' : ''}`} 
                            onClick={() => startSketch("polygon")} 
                            title="3D Massing"
                        >
                            <Box size={18} />
                        </button>
                        <button 
                            type="button" 
                            className={`toolbar-btn ${activeTool === 'rectangle' ? 'active' : ''}`} 
                            onClick={() => startSketch("rectangle")} 
                            title="Boundary"
                        >
                            <Square size={18} />
                        </button>
                    </div>

                    <div className="toolbar-divider" />

                    {/* Analysis & Tools Group */}
                    <div className="toolbar-group">
                        <button type="button" className="toolbar-btn" onClick={() => { }} title="Analysis">
                            <Zap size={18} />
                        </button>
                        <button type="button" className="toolbar-btn" onClick={() => { }} title="Comments">
                            <MessageSquare size={18} />
                        </button>
                        <button type="button" className="toolbar-btn" onClick={() => { }} title="Measure">
                            <Ruler size={18} />
                        </button>
                    </div>

                    <div className="toolbar-divider" />

                    {/* History Group */}
                    <div className="toolbar-group">
                        <button type="button" className="toolbar-btn" onClick={undo} title="Undo">
                            <Undo2 size={16} />
                        </button>
                        <button type="button" className="toolbar-btn" onClick={redo} title="Redo">
                            <Redo2 size={16} />
                        </button>
                        <button type="button" className="toolbar-btn" onClick={deleteSelected} title="Delete Selected">
                            <Trash2 size={16} />
                        </button>
                    </div>

                    <div className="toolbar-divider" />

                    {/* Meta Group */}
                    <div className="toolbar-group">
                        <button type="button" className="toolbar-btn" onClick={() => onSelectNode(null)} title="Select/Deselect">
                            <MousePointer2 size={18} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ArcGISMap;
