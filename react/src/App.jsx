import { useState, useCallback, useEffect } from 'react'
import Header from './components/Header'
import ProjectTree from './components/ProjectTree'
import PropertiesPanel from './components/PropertiesPanel'
import ArcGISMap from './components/ArcGISMap'
import AnalysisDashboard from './components/AnalysisDashboard'
import { useProject, useCompute, useOverrides, useConnectionStatus } from './hooks/useApi'
import { api } from './services/api'

// Sample project data structure
const sampleProject = {
    uid: 'proj-001',
    name: 'Urban Development Project',
    type: 'project',
    overrides: { floor_height: 3.5, setback: 5.0 },
    effective_properties: {
        num_floors: 10,
        floor_height: 3.5,
        setback: 5.0,
        use_type: 'residential',
        gfa_ratio: 0.8,
        color: '#4A90D9'
    },
    children: [
        {
            uid: 'site-001',
            name: 'Main Site',
            type: 'site',
            overrides: {},
            effective_properties: {
                num_floors: 10,
                floor_height: 3.5,
                setback: 5.0,
                use_type: 'residential',
                gfa_ratio: 0.8
            },
            children: [
                {
                    uid: 'bldg-001',
                    name: 'Tower A',
                    type: 'building',
                    overrides: { num_floors: 25, use_type: 'residential' },
                    effective_properties: {
                        num_floors: 25,
                        floor_height: 3.5,
                        setback: 5.0,
                        use_type: 'residential',
                        gfa_ratio: 0.8
                    },
                    children: [
                        {
                            uid: 'zone-001',
                            name: 'Residential Zone',
                            type: 'zone',
                            overrides: { use_type: 'residential' },
                            effective_properties: {
                                num_floors: 25,
                                floor_height: 3.5,
                                use_type: 'residential'
                            },
                            children: []
                        },
                        {
                            uid: 'zone-002',
                            name: 'Podium Retail',
                            type: 'zone',
                            overrides: { use_type: 'retail' },
                            effective_properties: {
                                num_floors: 25,
                                floor_height: 3.5,
                                use_type: 'retail'
                            },
                            children: []
                        }
                    ]
                },
                {
                    uid: 'bldg-002',
                    name: 'Building B',
                    type: 'building',
                    overrides: { num_floors: 8, use_type: 'commercial' },
                    effective_properties: {
                        num_floors: 8,
                        floor_height: 3.5,
                        setback: 5.0,
                        use_type: 'commercial',
                        gfa_ratio: 0.8
                    },
                    children: []
                },
                {
                    uid: 'bldg-003',
                    name: 'Res. Podium',
                    type: 'building',
                    overrides: { num_floors: 15, use_type: 'residential' },
                    effective_properties: {
                        num_floors: 15,
                        floor_height: 3.5,
                        setback: 5.0,
                        use_type: 'residential',
                        gfa_ratio: 0.8
                    },
                    children: [
                        {
                            uid: 'zone-003',
                            name: 'Land',
                            type: 'zone',
                            overrides: { use_type: 'amenity' },
                            effective_properties: { use_type: 'amenity' },
                            children: []
                        }
                    ]
                }
            ]
        },
        {
            uid: 'site-002',
            name: 'New Site',
            type: 'site',
            overrides: {},
            effective_properties: {},
            children: []
        }
    ]
}

// Sample analytics data
const sampleAnalytics = {
    tfa: 76501.24,
    gfa: 66631.82,
    siteArea: 14464,
    fsi: 4.61,
    efficiency: 40.8,
    storeys: 32,
    nsa: 58905.95,
    parking: 1050,
    units: 816,
    unitMix: [
        { type: 'Studio', count: 83, percent: 10.0, color: '#e74c3c' },
        { type: '1 Bedroom', count: 489, percent: 60.0, color: '#f39c12' },
        { type: '2 Bedroom', count: 163, percent: 20.0, color: '#3498db' },
        { type: '3 Bedroom', count: 81, percent: 10.0, color: '#9b59b6' }
    ]
}

/**
 * 🦒 Giraffe-Style RPC Dispatcher
 * Allows components to register and invoke remote methods
 */
const rpc = {
    methods: {},
    register(name, fn) { this.methods[name] = fn; },
    invoke(name, args) {
        if (this.methods[name]) return this.methods[name](args);
        console.warn(`RPC method ${name} not found`);
    }
};

function App() {
    const [projectId] = useState('proj-001') // Default for demo
    const { project: apiProject, loading: projectLoading } = useProject(projectId)
    const { compute, computing } = useCompute()
    const connectionStatus = useConnectionStatus()

    const [loading, setLoading] = useState(true)
    const [project, setProject] = useState(sampleProject)
    const [selectedNode, setSelectedNode] = useState(null)
    const [analytics, setAnalytics] = useState(sampleAnalytics)
    const [computeStatus, setComputeStatus] = useState('connected') // connected, computing, disconnected

    // Interaction State
    const [hoveredNodeUid, setHoveredNodeUid] = useState(null)
    const [filterCriteria, setFilterCriteria] = useState(null)
    const [visibilityMap, setVisibilityMap] = useState({})
    const [lockMap, setLockMap] = useState({})
    const [tempLayers, setTempLayers] = useState({}) // 🦒 SDK Temp Layer support

    // Register global RPC methods
    useEffect(() => {
        rpc.register('getSelectedFeatures', () => selectedNode ? [selectedNode] : []);
        rpc.register('updateRawSection', (node) => setProject(prev => {
            const updateNode = (n) => {
                if (n.uid === node.uid) return { ...n, ...node };
                if (n.children) return { ...n, children: n.children.map(updateNode) };
                return n;
            };
            return updateNode(prev);
        }));
        rpc.register('addTempLayerGeoJSON', ([name, data]) => {
            setTempLayers(prev => ({ ...prev, [name]: data }));
        });
    }, [selectedNode]);

    // 🦒 Inheritance Resolver (mimics backend logic)
    const recalculateTree = useCallback((node, parentEP = {}) => {
        const defaults = {
            num_floors: 10, floor_height: 3.5, setback: 5.0,
            use_type: 'residential', gfa_ratio: 0.8, color: '#3483fa'
        };
        const ep = { ...defaults, ...parentEP, ...(node.overrides || {}) };
        const newNode = { ...node, effective_properties: ep };
        if (newNode.children) {
            newNode.children = newNode.children.map(child => recalculateTree(child, ep));
        }
        return newNode;
    }, []);

    // Sync API project to state
    useEffect(() => {
        if (apiProject) {
            setProject(recalculateTree(apiProject))
        }
    }, [apiProject, recalculateTree])

    // Initialization simulation
    useEffect(() => {
        if (!projectLoading) {
            const timer = setTimeout(() => setLoading(false), 1500)
            return () => clearTimeout(timer)
        }
    }, [projectLoading])

    // Sync selectedNode when project tree changes (🦒 SDK Logic)
    useEffect(() => {
        if (selectedNode && project) {
            const findNode = (n) => {
                if (n.uid === selectedNode.uid) return n;
                if (n.children) {
                    for (const child of n.children) {
                        const found = findNode(child);
                        if (found) return found;
                    }
                }
                return null;
            };
            const updated = findNode(project);
            if (updated && JSON.stringify(updated) !== JSON.stringify(selectedNode)) {
                setSelectedNode(updated);
            }
        }
    }, [project, selectedNode]);

    const [selectionSource, setSelectionSource] = useState({ uid: null, timestamp: 0 });

    const handleNodeSelect = useCallback((node, fromTree = false) => {
        setSelectedNode(node);
        if (fromTree && node) {
            setSelectionSource({ uid: node.uid, timestamp: Date.now() });
        }
    }, []);

    const handleNodeHover = useCallback((nodeUid) => {
        setHoveredNodeUid(nodeUid)
    }, [])

    const handleOverrideChange = useCallback(async (nodeType, nodeUid, key, value) => {
        // Update the node's override in API
        try {
            console.log(`API update for ${nodeType} ${nodeUid}: ${key} = ${value}`)

            // Import API service dynamically or use from scope
            const { api } = await import('./services/api')
            await api.updateOverrides(nodeType, nodeUid, { [key]: value })

            // Local update for immediate feedback (Recalculates Inheritance)
            setProject(prev => {
                const defaults = {
                    num_floors: 10, floor_height: 3.5, setback: 5.0,
                    use_type: 'residential', gfa_ratio: 0.8, color: '#3483fa'
                };

                const updateAndRecalculate = (n, pEP = defaults) => {
                    let updated = n;
                    if (n.uid === nodeUid) {
                        const newOverrides = { ...n.overrides };
                        if (value === null) delete newOverrides[key];
                        else newOverrides[key] = value;
                        updated = { ...n, overrides: newOverrides };
                    }

                    const ep = { ...pEP, ...(updated.overrides || {}) };
                    const newNode = { ...updated, effective_properties: ep };

                    if (newNode.children) {
                        newNode.children = newNode.children.map(c => updateAndRecalculate(c, ep));
                    }
                    return newNode;
                };
                return updateAndRecalculate(prev);
            });
        } catch (err) {
            console.error("Failed to update override", err)
        }
    }, [])

    const handleToggleVisibility = useCallback((nodeUid) => {
        setVisibilityMap(prev => ({
            ...prev,
            [nodeUid]: prev[nodeUid] === false ? true : false
        }))
    }, [])

    const handleToggleLock = useCallback((nodeUid) => {
        setLockMap(prev => ({
            ...prev,
            [nodeUid]: !prev[nodeUid]
        }))
    }, [])

    const handleAddNode = useCallback(async (newBuilding) => {
        console.log("handleAddNode called in App.jsx", newBuilding);
        try {
            console.log("Sending create building request to API...");
            const created = await api.createBuilding({
                name: newBuilding.name,
                geojson: newBuilding.geojson,
                floors_number: newBuilding.floors_number,
                floor_to_floor_height: newBuilding.floor_to_floor_height
            });
            console.log("Building created successfully:", created);

            // Local update - preserve hierarchical structure (project -> site -> buildings)
            setProject(prev => {
                // If it's the expected tree structure
                if (prev && prev.children && prev.children[0] && Array.isArray(prev.children[0].children)) {
                    console.log("Updating hierarchical tree structure");
                    const updated = JSON.parse(JSON.stringify(prev)); // Deep clone for safety
                    updated.children[0].children.push(created);
                    return updated;
                }
                
                // Fallback for flat list
                console.log("Updating flat project list fallback");
                const buildings = Array.isArray(prev) ? prev : (prev.children?.[0]?.children || []);
                return [...buildings, created];
            });
            setSelectedNode(created);
        } catch (err) {
            console.error("API Persistence failed", err);
            alert(`Persistence failed: ${err.message}`);
        }
    }, [api]); // Explicitly include api dependency (from top-level import)

    const handleUpdateNode = useCallback(async (nodeUid, updates) => {
        console.log("handleUpdateNode called:", nodeUid, updates);
        // Local Optimistic Update
        setProject(prev => {
            const updateInTree = (node) => {
                if (node.uid === nodeUid) return { ...node, ...updates };
                if (node.children) return { ...node, children: node.children.map(updateInTree) };
                return node;
            };
            
            // Handle flat list fallback
            if (Array.isArray(prev)) {
                return prev.map(b => b.uid === nodeUid ? { ...b, ...updates } : b);
            }
            
            return updateInTree(prev);
        });

        // API Persistence
        try {
            await api.updateBuilding(nodeUid, updates);
            console.log("Building updated on API:", nodeUid);
        } catch (err) {
            console.error("API Update failed", err);
        }
    }, [api]);

    const handleDeleteNode = useCallback(async (nodeUid) => {
        console.log("handleDeleteNode called:", nodeUid);
        // Local update
        setProject(prev => {
            const deleteFromTree = (node) => {
                if (node.children) {
                    return {
                        ...node,
                        children: node.children
                            .filter(c => c.uid !== nodeUid)
                            .map(deleteFromTree)
                    };
                }
                return node;
            };

            // Handle flat list fallback
            if (Array.isArray(prev)) {
                return prev.filter(b => b.uid !== nodeUid);
            }

            return deleteFromTree(prev);
        });
        
        if (selectedNode?.uid === nodeUid) setSelectedNode(null);

        // API Deletion
        try {
            await api.deleteBuilding(nodeUid);
            console.log("Building deleted on API:", nodeUid);
        } catch (err) {
            console.error("API Deletion failed", err);
        }
    }, [selectedNode, api]);

    const handleCompute = useCallback(async () => {
        if (!selectedNode) return

        try {
            await compute(selectedNode.type, selectedNode.uid)
        } catch (err) {
            console.error("Compute failed", err)
        }
    }, [selectedNode, compute])

    if (loading) {
        return (
            <div className="loader-container">
                <div className="gapp-loader">
                    <svg width="194" height="56" viewBox="0 0 194 56" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path opacity="0.7" d="M11.1883 35.581L8.11179 54.0415L11.1869 44.6453C11.2473 44.4607 11.3601 44.2978 11.5116 44.1763L14.2536 41.9767L16.1485 40.0817C16.2716 39.9587 16.4246 39.8698 16.5925 39.8241L22.8099 38.1284C23.4142 37.9636 24.0195 38.3886 24.0698 39.013L25.3581 55.027L33.3712 8.00252C33.379 7.95696 33.3902 7.91206 33.4048 7.86822C33.5522 7.42623 34.0107 7.16806 34.465 7.27131L34.6747 7.31898C35.0098 7.39513 35.3605 7.29392 35.6035 7.05095L35.7805 6.87392C36.0384 6.61604 36.4162 6.519 36.7664 6.62068L37.6802 6.88598C38.0499 6.99332 38.429 6.74827 38.4829 6.36709C38.5237 6.07857 38.362 5.79952 38.0915 5.6913L32.9812 3.64719C32.3244 3.38444 31.6098 3.8682 31.6098 4.57567V5.04133C31.6098 5.13425 31.5969 5.22671 31.5714 5.31605L24.7999 29.0161C24.7161 29.3093 24.5032 29.5483 24.2216 29.6651L11.7915 34.8217C11.473 34.9539 11.245 35.2408 11.1883 35.581Z" fill="#ED462C" />
                        <path fillRule="evenodd" clipRule="evenodd" d="M31.1941 1.69405C30.9211 1.5733 30.6477 1.86233 30.7835 2.12818C31.0194 2.59015 31.0642 3.12634 30.9084 3.62109L23.8025 26.1774C23.4769 27.2107 22.7029 28.0422 21.6955 28.4407L9.62944 33.2141L6.87499 53.6138C6.83874 53.8823 7.04753 54.1212 7.31847 54.1212C7.51142 54.1212 7.68264 53.9975 7.74329 53.8144L10.7195 44.8261C10.9234 44.2104 11.29 43.6613 11.7805 43.237L16.2255 39.3913C17.2049 38.544 18.5641 38.2887 19.7841 38.7229L20.7107 39.0527C22.0484 39.5289 22.9807 40.7476 23.0901 42.1634L23.9692 53.5363C23.9947 53.8664 24.27 54.1212 24.601 54.1212C24.9108 54.1212 25.1751 53.8973 25.2261 53.5918L32.8449 7.94576C33.0196 6.89923 34.1315 6.29842 35.1009 6.721L35.451 6.42617C36.0216 5.94567 36.7892 5.76929 37.5069 5.93675C37.8542 6.01778 38.2032 5.81655 38.3073 5.49557C38.4129 5.16998 38.2552 4.81727 37.9422 4.67881L31.1941 1.69405ZM5.53334 38.3039L3.84089 40.1129C3.75227 40.2054 3.67304 40.3064 3.60436 40.4145L2.76334 41.7384C2.6527 41.9125 2.6292 42.1282 2.69976 42.3221C2.8981 42.8673 3.65066 42.9146 3.91576 42.3986L5.53334 38.3039ZM7.40363 37.2954L5.392 43.1571C4.46505 44.9613 1.83362 44.7957 1.1401 42.8896C0.893407 42.2116 0.975552 41.4574 1.36244 40.8484L2.20346 39.5245C2.33099 39.3238 2.47813 39.1362 2.64272 38.9645L8.27303 32.0471C8.35563 31.9609 8.45585 31.8936 8.56685 31.8497L21.085 26.8974C21.6274 26.6828 22.0442 26.2351 22.2195 25.6787L29.3254 3.1224C29.3504 3.04305 29.3432 2.95706 29.3053 2.88296C28.4589 1.22542 30.1633 -0.57663 31.8654 0.176212L38.6136 3.16097C39.7046 3.64353 40.2541 4.87283 39.8861 6.00759C39.51 7.16708 38.2981 7.82563 37.1298 7.55301C36.9131 7.50245 36.6833 7.55816 36.52 7.69568L36.1549 8.00319C35.6866 8.39756 35.0376 8.49518 34.4753 8.2588L26.8632 53.8651C26.6786 54.9707 25.7219 55.7809 24.601 55.7809C23.403 55.7809 22.4068 54.8587 22.3144 53.6642L21.4354 42.2913C21.3764 41.5289 20.8744 40.8727 20.1541 40.6163L19.2276 40.2865C18.5707 40.0527 17.8388 40.1902 17.3114 40.6464L12.8664 44.4921C12.6023 44.7206 12.4049 45.0163 12.2951 45.3478L9.31884 54.3361C9.03325 55.1986 8.22701 55.7809 7.31847 55.7809C6.04266 55.7809 5.05952 54.6561 5.23023 53.3918L7.40363 37.2954Z" fill="white" />
                    </svg>
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" width="40px" height="40px" viewBox="0 0 100 100" style={{ animation: 'spin 2s linear infinite' }}>
                        <path fill="white" d="M73,50c0-12.7-10.3-23-23-23S27,37.3,27,50 M30.9,50c0-10.5,8.5-19.1,19.1-19.1S69.1,39.5,69.1,50"></path>
                    </svg>
                </div>
            </div>
        )
    }

    return (
        <div className="app-layout">
            <header className="app-header">
                <div className="logo">
                    <div className="logo-icon" style={{ background: 'var(--accent-orange)' }} />
                    <span style={{ color: 'white', fontWeight: 800, letterSpacing: '1px' }}>GROWVITY</span>
                </div>
                <nav className="menu-bar">
                    <div className="menu-item">Project</div>
                    <div className="menu-item">Analysis</div>
                    <div className="menu-item">Settings</div>
                </nav>
                <div className="status-bar">
                    <div className="status-indicator">
                        <div className={`status-dot ${connectionStatus === 'connected' ? (computing ? 'computing' : 'connected') : 'disconnected'}`} />
                        <span style={{ fontSize: '10px', fontWeight: 600 }}>
                            {connectionStatus === 'connected'
                                ? (computing ? 'COMPUTING' : 'LIVE')
                                : 'OFFLINE'}
                        </span>
                    </div>
                </div>
            </header>

            <div className="left-sidebar">
                <div className="panel-section scrollable">
                    <ProjectTree
                        project={project}
                        selectedNode={selectedNode}
                        onSelectNode={(node) => handleNodeSelect(node, true)}
                        hoveredNodeUid={hoveredNodeUid}
                        onHoverNode={handleNodeHover}
                        visibilityMap={visibilityMap}
                        onToggleVisibility={handleToggleVisibility}
                        lockMap={lockMap}
                        onToggleLock={handleToggleLock}
                        filterCriteria={filterCriteria}
                    />
                </div>

                <div className="panel-section">
                    <PropertiesPanel
                        node={selectedNode}
                        onOverrideChange={(uid, key, value) => handleOverrideChange(selectedNode.type, uid, key, value)}
                        onUpdateNode={handleUpdateNode}
                    />
                </div>
            </div>

            <div className="main-viewer">
                <ArcGISMap
                    selectedNode={selectedNode}
                    onSelectNode={handleNodeSelect}
                    projectData={project}
                    hoveredNodeUid={hoveredNodeUid}
                    filterCriteria={filterCriteria}
                    onHoverNode={handleNodeHover}
                    visibilityMap={visibilityMap}
                    onAddNode={handleAddNode}
                    onUpdateNode={handleUpdateNode}
                    onDeleteNode={handleDeleteNode}
                    rpc={rpc}
                    tempLayers={tempLayers}
                    selectionSource={selectionSource}
                />
            </div>

            <div className="right-sidebar scrollable">
                <AnalysisDashboard
                    project={project}
                    analytics={analytics}
                    selectedNode={selectedNode}
                    hoveredNodeUid={hoveredNodeUid}
                    onHoverNode={handleNodeHover}
                    filterCriteria={filterCriteria}
                    onFilterChange={setFilterCriteria}
                    rpc={rpc}
                />
            </div>
        </div>
    )
}

export default App
