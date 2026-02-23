import { useState, useEffect, useCallback } from 'react'
import { api } from '../services/api'

/**
 * Hook for fetching and managing project data
 */
export function useProject(projectUid) {
    const [project, setProject] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    const fetchProject = useCallback(async () => {
        if (!projectUid) {
            setProject(null)
            setLoading(false)
            return
        }

        setLoading(true)
        setError(null)

        try {
            const tree = await api.getProjectTree(projectUid)
            setProject(tree)
        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }, [projectUid])

    useEffect(() => {
        fetchProject()
    }, [fetchProject])

    return { project, loading, error, refetch: fetchProject }
}

/**
 * Hook for managing geometry computation
 */
export function useCompute() {
    const [computing, setComputing] = useState(false)
    const [geometry, setGeometry] = useState(null)
    const [error, setError] = useState(null)

    const compute = useCallback(async (nodeType, uid, options = {}) => {
        setComputing(true)
        setError(null)

        try {
            const result = await api.computeGeometry(nodeType, uid, options)
            setGeometry(result.geometry_glb_base64)
            return result
        } catch (err) {
            setError(err.message)
            throw err
        } finally {
            setComputing(false)
        }
    }, [])

    const reset = useCallback(() => {
        setGeometry(null)
        setError(null)
    }, [])

    return { compute, computing, geometry, error, reset }
}

/**
 * Hook for managing node overrides
 */
export function useOverrides(nodeType, uid) {
    const [overrides, setOverrides] = useState({})
    const [effectiveProperties, setEffectiveProperties] = useState({})
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState(null)

    // Fetch effective properties
    const fetchEffective = useCallback(async () => {
        if (!nodeType || !uid) return

        try {
            const result = await api.getEffectiveProperties(nodeType, uid)
            setEffectiveProperties(result.effective_properties || {})
        } catch (err) {
            setError(err.message)
        }
    }, [nodeType, uid])

    useEffect(() => {
        fetchEffective()
    }, [fetchEffective])

    // Update an override
    const setOverride = useCallback(async (key, value) => {
        setSaving(true)
        setError(null)

        try {
            const result = await api.updateOverrides(nodeType, uid, { [key]: value })
            setOverrides(result.overrides || {})
            setEffectiveProperties(result.effective_properties || {})
            return result
        } catch (err) {
            setError(err.message)
            throw err
        } finally {
            setSaving(false)
        }
    }, [nodeType, uid])

    // Clear an override (inherit from parent)
    const clearOverride = useCallback(async (key) => {
        return setOverride(key, null)
    }, [setOverride])

    return {
        overrides,
        effectiveProperties,
        setOverride,
        clearOverride,
        saving,
        error,
        refetch: fetchEffective
    }
}

/**
 * Hook for connection status
 */
export function useConnectionStatus() {
    const [status, setStatus] = useState('checking')

    useEffect(() => {
        const checkConnection = async () => {
            try {
                await api.getProjects()
                setStatus('connected')
            } catch {
                setStatus('disconnected')
            }
        }

        checkConnection()

        // Check every 30 seconds
        const interval = setInterval(checkConnection, 30000)
        return () => clearInterval(interval)
    }, [])

    return status
}
