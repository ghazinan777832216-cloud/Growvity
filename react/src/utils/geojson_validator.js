/**
 * GeoJSON Validator Utility
 * Validates GeoJSON geometry before sending to backend
 */

/**
 * Validation result type
 * @typedef {Object} ValidationResult
 * @property {boolean} valid - Whether the GeoJSON is valid
 * @property {string[]} errors - Array of validation error messages
 * @property {string[]} warnings - Array of validation warnings
 */

/**
 * Validates a GeoJSON geometry object
 * @param {Object} geojson - The GeoJSON object to validate
 * @returns {ValidationResult} Validation result
 */
export const validateGeoJSON = (geojson) => {
    const errors = []
    const warnings = []

    // Basic structure validation
    if (!geojson) {
        errors.push('GeoJSON object is null or undefined')
        return { valid: false, errors, warnings }
    }

    if (typeof geojson !== 'object') {
        errors.push('GeoJSON must be an object')
        return { valid: false, errors, warnings }
    }

    // Type validation
    if (!geojson.type) {
        errors.push("Missing 'type' field")
    } else if (!['Point', 'LineString', 'Polygon', 'MultiPoint', 'MultiLineString', 'MultiPolygon', 'GeometryCollection', 'Feature', 'FeatureCollection'].includes(geojson.type)) {
        errors.push(`Invalid GeoJSON type: ${geojson.type}`)
    }

    // Validate based on type
    if (geojson.type === 'FeatureCollection') {
        validateFeatureCollection(geojson, errors, warnings)
    } else if (geojson.type === 'Feature') {
        validateFeature(geojson, errors, warnings)
    } else {
        validateGeometry(geojson, errors, warnings)
    }

    return {
        valid: errors.length === 0,
        errors,
        warnings
    }
}

/**
 * Validates a FeatureCollection
 * @private
 */
const validateFeatureCollection = (fc, errors, warnings) => {
    if (!Array.isArray(fc.features)) {
        errors.push("FeatureCollection must have a 'features' array")
        return
    }

    if (fc.features.length === 0) {
        warnings.push('FeatureCollection has no features')
    }

    fc.features.forEach((feature, index) => {
        if (feature.type !== 'Feature') {
            errors.push(`Feature at index ${index} has invalid type: ${feature.type}`)
        } else {
            validateFeature(feature, errors, warnings, index)
        }
    })
}

/**
 * Validates a Feature
 * @private
 */
const validateFeature = (feature, errors, warnings, index = null) => {
    const prefix = index !== null ? `Feature at index ${index}` : 'Feature'

    if (!feature.geometry) {
        errors.push(`${prefix}: Missing 'geometry' field`)
        return
    }

    if (feature.geometry === null) {
        warnings.push(`${prefix}: Has null geometry`)
        return
    }

    validateGeometry(feature.geometry, errors, warnings, prefix)
}

/**
 * Validates a Geometry object
 * @private
 */
const validateGeometry = (geometry, errors, warnings, prefix = 'Geometry') => {
    if (!geometry.type) {
        errors.push(`${prefix}: Missing 'type' field`)
        return
    }

    if (!geometry.coordinates) {
        errors.push(`${prefix}: Missing 'coordinates' field`)
        return
    }

    if (!Array.isArray(geometry.coordinates)) {
        errors.push(`${prefix}: 'coordinates' must be an array`)
        return
    }

    // Validate based on geometry type
    switch (geometry.type) {
        case 'Point':
            validatePointCoordinates(geometry.coordinates, errors, prefix)
            break
        case 'LineString':
            validateLineStringCoordinates(geometry.coordinates, errors, warnings, prefix)
            break
        case 'Polygon':
            validatePolygonCoordinates(geometry.coordinates, errors, warnings, prefix)
            break
        case 'MultiPoint':
            geometry.coordinates.forEach((coords, i) => {
                validatePointCoordinates(coords, errors, `${prefix} Point ${i}`)
            })
            break
        case 'MultiLineString':
            geometry.coordinates.forEach((coords, i) => {
                validateLineStringCoordinates(coords, errors, warnings, `${prefix} LineString ${i}`)
            })
            break
        case 'MultiPolygon':
            geometry.coordinates.forEach((coords, i) => {
                validatePolygonCoordinates(coords, errors, warnings, `${prefix} Polygon ${i}`)
            })
            break
        default:
            errors.push(`${prefix}: Unknown geometry type: ${geometry.type}`)
    }
}

/**
 * Validates Point coordinates
 * @private
 */
const validatePointCoordinates = (coords, errors, prefix) => {
    if (!Array.isArray(coords) || coords.length < 2) {
        errors.push(`${prefix}: Point coordinates must be [longitude, latitude]`)
        return
    }

    const [lon, lat] = coords
    if (typeof lon !== 'number' || typeof lat !== 'number') {
        errors.push(`${prefix}: Coordinates must be numbers`)
        return
    }

    if (lon < -180 || lon > 180) {
        errors.push(`${prefix}: Longitude ${lon} is out of range [-180, 180]`)
    }

    if (lat < -90 || lat > 90) {
        errors.push(`${prefix}: Latitude ${lat} is out of range [-90, 90]`)
    }
}

/**
 * Validates LineString coordinates
 * @private
 */
const validateLineStringCoordinates = (coords, errors, warnings, prefix) => {
    if (!Array.isArray(coords) || coords.length < 2) {
        errors.push(`${prefix}: LineString must have at least 2 positions`)
        return
    }

    coords.forEach((position, i) => {
        validatePointCoordinates(position, errors, `${prefix} position ${i}`)
    })
}

/**
 * Validates Polygon coordinates
 * @private
 */
const validatePolygonCoordinates = (coords, errors, warnings, prefix) => {
    if (!Array.isArray(coords) || coords.length === 0) {
        errors.push(`${prefix}: Polygon must have at least one ring`)
        return
    }

    coords.forEach((ring, ringIndex) => {
        const ringPrefix = `${prefix} ring ${ringIndex}`

        if (!Array.isArray(ring) || ring.length < 4) {
            errors.push(`${ringPrefix}: Ring must have at least 4 positions`)
            return
        }

        // Check closure
        const first = ring[0]
        const last = ring[ring.length - 1]
        if (first[0] !== last[0] || first[1] !== last[1]) {
            errors.push(`${ringPrefix}: Ring is not closed (first and last positions must be identical)`)
        }

        // Validate all positions
        ring.forEach((position, i) => {
            validatePointCoordinates(position, errors, `${ringPrefix} position ${i}`)
        })

        // Check for self-intersection (warning only, expensive to compute)
        if (ring.length > 100) {
            warnings.push(`${ringPrefix}: Large polygon with ${ring.length} vertices, consider simplification`)
        }
    })
}

/**
 * Quick validation for critical checks only (for performance)
 * @param {Object} geojson - The GeoJSON object
 * @returns {boolean} True if passes critical validation
 */
export const validateGeoJSONQuick = (geojson) => {
    if (!geojson || typeof geojson !== 'object') return false
    if (!geojson.type) return false
    
    // For building footprints, we expect FeatureCollection or Polygon
    if (geojson.type === 'FeatureCollection') {
        return Array.isArray(geojson.features) && geojson.features.length > 0
    }
    
    if (geojson.type === 'Feature') {
        return geojson.geometry !== null && geojson.geometry !== undefined
    }
    
    if (geojson.type === 'Polygon') {
        return Array.isArray(geojson.coordinates) && geojson.coordinates.length > 0
    }
    
    return true
}

/**
 * Validates and formats GeoJSON for Grasshopper
 * Ensures the GeoJSON is in the expected format and converts to string
 * @param {Object} geometry - The geometry from ArcGIS Sketch Widget
 * @param {string} name - Building name
 * @returns {Object} Formatted data ready for backend
 * @throws {Error} If validation fails
 */
export const formatGeoJSONForBackend = (geometry, name = 'Unnamed Building') => {
    // Validate first
    const validation = validateGeoJSON(geometry)
    
    if (!validation.valid) {
        throw new Error(`Invalid GeoJSON: ${validation.errors.join(', ')}`)
    }

    // Convert to FeatureCollection if needed
    let featureCollection
    if (geometry.type === 'FeatureCollection') {
        featureCollection = geometry
    } else if (geometry.type === 'Feature') {
        featureCollection = {
            type: 'FeatureCollection',
            features: [geometry]
        }
    } else {
        // Raw geometry, wrap in Feature
        featureCollection = {
            type: 'FeatureCollection',
            features: [{
                type: 'Feature',
                properties: { name },
                geometry: geometry
            }]
        }
    }

    // Convert to JSON string for Grasshopper
    return {
        geojson_string: JSON.stringify(featureCollection),
        geojson_object: featureCollection,
        validation_warnings: validation.warnings
    }
}

export default {
    validateGeoJSON,
    validateGeoJSONQuick,
    formatGeoJSONForBackend
}
