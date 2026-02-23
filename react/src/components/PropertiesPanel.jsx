import { useState, useEffect } from 'react'
import { RefreshCw, Link, Unlink } from 'lucide-react'

// Property definitions with metadata
const PROPERTY_DEFINITIONS = {
    num_floors: {
        label: 'Number of Floors',
        type: 'number',
        min: 1,
        max: 200,
        step: 1,
        unit: '',
        default: 10
    },
    floor_height: {
        label: 'Floor Height',
        type: 'number',
        min: 2.5,
        max: 10,
        step: 0.1,
        unit: 'm',
        default: 3.5
    },
    setback: {
        label: 'Setback',
        type: 'number',
        min: 0,
        max: 50,
        step: 0.5,
        unit: 'm',
        default: 5.0
    },
    use_type: {
        label: 'Use Type',
        type: 'select',
        options: [
            { value: 'residential', label: 'Residential' },
            { value: 'commercial', label: 'Commercial' },
            { value: 'retail', label: 'Retail' },
            { value: 'office', label: 'Office' },
            { value: 'amenity', label: 'Amenity' }
        ],
        default: 'residential'
    },
    gfa_ratio: {
        label: 'GFA Ratio',
        type: 'number',
        min: 0,
        max: 1,
        step: 0.05,
        unit: '',
        default: 0.8
    },
    color: {
        label: 'Color',
        type: 'color',
        default: '#4A90D9'
    }
}

// Properties shown for each node type
const NODE_PROPERTIES = {
    project: ['floor_height', 'setback', 'color'],
    site: ['floor_height', 'setback', 'gfa_ratio', 'color'],
    building: ['num_floors', 'floor_height', 'setback', 'use_type', 'gfa_ratio', 'color'],
    zone: ['use_type', 'gfa_ratio', 'color']
}

function PropertyField({ propKey, definition, value, isOverridden, effectiveValue, onChange, onClearOverride }) {
    const handleChange = (e) => {
        let newValue = e.target.value
        if (definition.type === 'number') {
            newValue = parseFloat(newValue)
            if (isNaN(newValue)) return
        }
        onChange(propKey, newValue)
    }

    const displayValue = value !== undefined ? value : effectiveValue

    return (
        <div className="input-group">
            <div className="input-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{definition.label}</span>
                {isOverridden ? (
                    <button
                        className="btn btn-icon"
                        style={{ padding: '2px' }}
                        title="Clear override (inherit from parent)"
                        onClick={() => onClearOverride(propKey)}
                    >
                        <Unlink size={12} />
                    </button>
                ) : (
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                        inherited
                    </span>
                )}
            </div>

            {definition.type === 'select' ? (
                <select
                    className="input-field select-field"
                    value={displayValue}
                    onChange={handleChange}
                    style={!isOverridden ? { opacity: 0.6, fontStyle: 'italic' } : {}}
                >
                    {definition.options.map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                </select>
            ) : definition.type === 'color' ? (
                <div className="input-with-unit">
                    <input
                        type="color"
                        className="input-field"
                        value={displayValue}
                        onChange={handleChange}
                        style={{
                            opacity: !isOverridden ? 0.6 : 1,
                            padding: '2px',
                            height: '32px',
                            flex: 1
                        }}
                    />
                </div>
            ) : (
                <div className="input-with-unit">
                    <input
                        type="number"
                        className="input-field"
                        value={displayValue}
                        onChange={handleChange}
                        min={definition.min}
                        max={definition.max}
                        step={definition.step}
                        style={!isOverridden ? { opacity: 0.6, fontStyle: 'italic' } : {}}
                    />
                    {definition.unit && (
                        <span className="input-unit">{definition.unit}</span>
                    )}
                </div>
            )}
        </div>
    )
}

function PropertiesPanel({ node, onOverrideChange }) {
    if (!node) {
        return (
            <div className="properties-panel">
                <div className="panel-header">
                    <span>Properties</span>
                </div>
                <div className="panel-content" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    Select a node to view and edit properties
                </div>
            </div>
        )
    }

    const properties = NODE_PROPERTIES[node.type] || []
    const overrides = node.overrides || {}
    const effectiveProps = node.effective_properties || {}

    const handlePropertyChange = (key, value) => {
        onOverrideChange(node.uid, key, value)
    }

    const handleClearOverride = (key) => {
        onOverrideChange(node.uid, key, null)
    }

    // Calculate computed values
    const footprint = 500; // Mock footprint area
    const gfa = (effectiveProps.num_floors || 10) * footprint * (effectiveProps.gfa_ratio || 0.8)
    const tfa = (effectiveProps.num_floors || 10) * footprint
    const totalHeight = (effectiveProps.num_floors || 10) * (effectiveProps.floor_height || 3.5)

    const handleResetAll = () => {
        if (window.confirm("Reset all overrides for this node?")) {
            properties.forEach(key => onOverrideChange(node.uid, key, null))
        }
    }

    return (
        <div className="properties-panel">
            <div className="panel-header">
                <span>Properties</span>
                <button
                    className="btn btn-icon"
                    style={{ padding: '2px' }}
                    title="Reset all overrides"
                    onClick={handleResetAll}
                >
                    <RefreshCw size={14} />
                </button>
            </div>

            <div className="panel-content scrollable" style={{ maxHeight: '300px' }}>
                {/* Node info */}
                <div className="input-group">
                    <div className="input-label">Name</div>
                    <input
                        type="text"
                        className="input-field"
                        value={node.name}
                        onChange={(e) => onUpdateNode && onUpdateNode(node.uid, { name: e.target.value })}
                    />
                </div>

                <div className="input-group">
                    <div className="input-label">Type</div>
                    <input
                        type="text"
                        className="input-field"
                        value={node.type ? (node.type.charAt(0).toUpperCase() + node.type.slice(1)) : 'Unknown'}
                        readOnly
                        style={{ textTransform: 'capitalize' }}
                    />
                </div>

                <div style={{
                    height: '1px',
                    background: 'var(--border-color)',
                    margin: '16px 0'
                }}></div>

                {/* Dynamic properties */}
                {properties.map(propKey => {
                    const definition = PROPERTY_DEFINITIONS[propKey]
                    if (!definition) return null

                    return (
                        <PropertyField
                            key={propKey}
                            propKey={propKey}
                            definition={definition}
                            value={overrides[propKey]}
                            isOverridden={propKey in overrides}
                            effectiveValue={effectiveProps[propKey] || definition.default}
                            onChange={handlePropertyChange}
                            onClearOverride={handleClearOverride}
                        />
                    )
                })}

                {/* Computed values */}
                {node.type === 'building' && (
                    <>
                        <div style={{ height: '1px', background: 'var(--border-color)', margin: '16px 0' }}></div>
                        <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '12px', textTransform: 'uppercase' }}>
                            Node Metrics
                        </div>

                        <div className="metric-card" style={{ background: 'var(--bg-tertiary)', marginBottom: '8px' }}>
                            <span className="metric-label">GFA</span>
                            <span className="metric-value">{gfa.toLocaleString()}<span className="metric-unit">m²</span></span>
                        </div>

                        <div className="metric-card" style={{ background: 'var(--bg-tertiary)', marginBottom: '8px' }}>
                            <span className="metric-label">TFA</span>
                            <span className="metric-value">{tfa.toLocaleString()}<span className="metric-unit">m²</span></span>
                        </div>

                        <div className="metric-card" style={{ background: 'var(--bg-tertiary)' }}>
                            <span className="metric-label">Total Height</span>
                            <span className="metric-value">
                                {totalHeight.toFixed(1)}
                                <span className="metric-unit">m</span>
                            </span>
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}

export default PropertiesPanel
