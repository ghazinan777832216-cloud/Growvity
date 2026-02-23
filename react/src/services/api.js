/**
 * Growvity API Service - Simplified
 * Handles all communication with Django backend
 */

const API_BASE_URL = '/api'

class ApiService {
    /**
     * Generic fetch wrapper with error handling
     */
    async request(endpoint, options = {}) {
        const url = `${API_BASE_URL}${endpoint}`

        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json',
            },
        }

        const response = await fetch(url, { ...defaultOptions, ...options })

        if (!response.ok) {
            const error = await response.json().catch(() => ({}))
            throw new Error(error.message || `HTTP ${response.status}`)
        }

        // Handle 204 No Content
        if (response.status === 204) {
            return null
        }

        return response.json()
    }

    // ==================== BUILDING ENDPOINTS ====================

    async getBuildings() {
        return this.request('/buildings/')
    }

    async getBuilding(uid) {
        return this.request(`/buildings/${uid}/`)
    }

    async createBuilding(data) {
        return this.request('/buildings/', {
            method: 'POST',
            body: JSON.stringify(data)
        })
    }

    async updateBuilding(uid, data) {
        return this.request(`/buildings/${uid}/`, {
            method: 'PATCH',
            body: JSON.stringify(data)
        })
    }

    async deleteBuilding(uid) {
        return this.request(`/buildings/${uid}/`, {
            method: 'DELETE'
        })
    }

    async recomputeBuilding(uid) {
        return this.request(`/buildings/${uid}/recompute/`, {
            method: 'POST'
        })
    }

    // ==================== HEALTH CHECK ====================

    async healthCheck() {
        return this.request('/')
    }

    // ==================== PROJECT ENDPOINTS (Added for Compatibility) ====================

    async getProjects() {
        return this.request('/projects/')
    }

    async getProjectTree(uid) {
        return this.request(`/projects/${uid}/tree/`)
    }

    // ==================== COMPUTE / OVERRIDES ENDPOINTS ====================

    async computeGeometry(nodeType, uid, options = {}) {
        // Only buildings support computation in simplified backend
        if (nodeType === 'building') {
            return this.recomputeBuilding(uid)
        }
        throw new Error(`Computation not supported for ${nodeType}`)
    }

    async getEffectiveProperties(nodeType, uid) {
        // Mock response as backend doesn't support this yet
        return { effective_properties: {} }
    }

    async updateOverrides(nodeType, uid, overrides) {
        // Mock response or map to building update if applicable
        if (nodeType === 'building') {
            return this.updateBuilding(uid, overrides)
        }
        // For other types, just return success with input overrides (optimistic)
        return { overrides, effective_properties: {} }
    }
}

// Export singleton instance
export const api = new ApiService()

// Export for testing
export default ApiService
