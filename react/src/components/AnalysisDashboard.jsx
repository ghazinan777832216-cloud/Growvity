import { useState } from 'react'
import {
    Building2, Square, Layers, TrendingUp, Car,
    Users, Home, BarChart3, PieChart
} from 'lucide-react'

function MetricCard({ icon: Icon, label, value, unit }) {
    return (
        <div className="metric-card">
            <div className="metric-label">
                <Icon size={14} />
                <span>{label}</span>
            </div>
            <div className="metric-value">
                {typeof value === 'number' ? value.toLocaleString() : value}
                {unit && <span className="metric-unit">{unit}</span>}
            </div>
        </div>
    )
}

function UnitMixRow({ type, count, percent, color, onClick, isActive, isDimmed }) {
    return (
        <div
            className={`unit-mix-row ${isActive ? 'active' : ''}`}
            onClick={onClick}
            style={{
                cursor: 'pointer',
                opacity: isDimmed ? 0.3 : 1,
                transition: 'opacity 0.2s',
                backgroundColor: isActive ? 'var(--bg-tertiary)' : 'transparent',
                padding: '4px',
                borderRadius: '4px'
            }}
        >
            <div className="unit-mix-color" style={{ backgroundColor: color }}></div>
            <span className="unit-mix-label">{type}</span>
            <span className="unit-mix-count">{count}</span>
            <span className="unit-mix-percent">{percent.toFixed(1)} %</span>
        </div>
    )
}

function ProgressMetric({ label, value, max, color }) {
    const percent = Math.min((value / max) * 100, 100)

    return (
        <div style={{ marginBottom: '12px' }}>
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '4px',
                fontSize: '12px'
            }}>
                <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                    {value.toFixed(1)}%
                </span>
            </div>
            <div className="progress-bar">
                <div
                    className="progress-fill"
                    style={{
                        width: `${percent}%`,
                        backgroundColor: color
                    }}
                ></div>
            </div>
        </div>
    )
}

function AnalysisDashboard({ project, analytics: sampleAnalytics, selectedNode, filterCriteria, onFilterChange, rpc }) {
    const [activeTab, setActiveTab] = useState('analytics')

    // 🦒 Reactive Metric Calculation (SDK Pattern)
    const calculateMetrics = (node) => {
        let metrics = { tfa: 0, gfa: 0, storeys: 0, units: 0 };

        const traverse = (n) => {
            if (n.type === 'building') {
                const ep = n.effective_properties || {};
                const floors = ep.num_floors || 1;
                const footprint = 500; // Mock footprint area for now
                metrics.gfa += floors * footprint * (ep.gfa_ratio || 0.8);
                metrics.tfa += floors * footprint;
                metrics.storeys = Math.max(metrics.storeys, floors);
                metrics.units += Math.floor(metrics.gfa / 80); // Avg 80m2 per unit
            }
            if (n.children) n.children.forEach(traverse);
        };

        traverse(node);
        return metrics;
    };

    const liveMetrics = project ? calculateMetrics(project) : null;
    const analytics = liveMetrics ? { ...sampleAnalytics, ...liveMetrics } : sampleAnalytics;

    const handleFilter = (key, value) => {
        if (filterCriteria?.key === key && filterCriteria?.value === value) {
            onFilterChange(null) // Toggle off
        } else {
            console.log(`Setting filter: ${key} = ${value}`);
            onFilterChange({ key, value })
        }
    }

    if (!analytics) {
        return (
            <div className="analysis-dashboard">
                <div className="panel-header">
                    <span>Analysis</span>
                </div>
                <div className="panel-content" style={{
                    padding: '24px',
                    textAlign: 'center',
                    color: 'var(--text-muted)'
                }}>
                    No analytics data available
                </div>
            </div>
        )
    }

    return (
        <div className="analysis-dashboard">
            {/* Tabs */}
            <div className="tabs">
                <button
                    type="button"
                    className={`tab ${activeTab === 'analytics' ? 'active' : ''}`}
                    onClick={() => setActiveTab('analytics')}
                >
                    Analytics
                </button>
                <button
                    type="button"
                    className={`tab ${activeTab === 'distribution' ? 'active' : ''}`}
                    onClick={() => setActiveTab('distribution')}
                >
                    Area Distribution
                </button>
            </div>

            {activeTab === 'analytics' && (
                <div className="panel-content">
                    {/* Building Space Distribution Header */}
                    <div style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        color: 'var(--text-secondary)',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                    }}>
                        Building Space Distribution
                    </div>

                    {/* Primary metrics row */}
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '8px',
                        marginBottom: '16px'
                    }}>
                        <div style={{
                            background: 'var(--bg-tertiary)',
                            padding: '12px',
                            borderRadius: '6px',
                            textAlign: 'center'
                        }}>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>TFA</div>
                            <div style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)' }}>
                                {analytics.tfa.toLocaleString()}
                            </div>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>m²</div>
                        </div>
                        <div style={{
                            background: 'var(--bg-tertiary)',
                            padding: '12px',
                            borderRadius: '6px',
                            textAlign: 'center'
                        }}>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>GFA</div>
                            <div style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)' }}>
                                {analytics.gfa.toLocaleString()}
                            </div>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>m²</div>
                        </div>
                    </div>

                    {/* Secondary metrics */}
                    <MetricCard icon={Square} label="Site Area" value={analytics.siteArea} unit="m²" />
                    <MetricCard icon={TrendingUp} label="FSI" value={analytics.fsi.toFixed(2)} unit="" />

                    <div style={{ height: '1px', background: 'var(--border-color)', margin: '16px 0' }}></div>

                    {/* Efficiency */}
                    <ProgressMetric
                        label="Efficiency"
                        value={analytics.efficiency}
                        max={100}
                        color="var(--accent-green)"
                    />

                    <div style={{ height: '1px', background: 'var(--border-color)', margin: '16px 0' }}></div>

                    {/* Building metrics */}
                    <MetricCard icon={Layers} label="Storeys" value={analytics.storeys} unit="" />
                    <MetricCard icon={Building2} label="NSA" value={analytics.nsa.toLocaleString()} unit="m²" />
                    <MetricCard icon={Car} label="Parking" value={`${analytics.parking}/0`} unit="" />
                    <MetricCard icon={Users} label="Units" value={analytics.units} unit="" />

                    <div style={{ height: '1px', background: 'var(--border-color)', margin: '16px 0' }}></div>

                    {/* Unit Mix */}
                    <div style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        color: 'var(--text-secondary)',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                    }}>
                        <span>Unit Mix</span>
                        {filterCriteria && (
                            <button
                                type="button"
                                className="btn-icon-small"
                                onClick={() => onFilterChange(null)}
                                title="Clear Filter"
                                style={{ fontSize: '10px', opacity: 0.8 }}
                            >
                                Clear Filter
                            </button>
                        )}
                    </div>

                    {analytics.unitMix.map((unit, index) => {
                        const isFiltered = filterCriteria?.key === 'unit_type' && filterCriteria?.value === unit.type;
                        const isDimmed = filterCriteria && !isFiltered;

                        return (
                            <UnitMixRow
                                key={index}
                                type={unit.type}
                                count={unit.count}
                                percent={unit.percent}
                                color={unit.color}
                                onClick={() => handleFilter('use_type', unit.type)}
                                isActive={isFiltered}
                                isDimmed={isDimmed}
                            />
                        )
                    })}
                </div>
            )}

            {activeTab === 'distribution' && (
                <div className="panel-content">
                    {/* ... (Keep existing distribution code, future enhancement: add filtering here too) ... */}
                    <div style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        color: 'var(--text-secondary)',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                    }}>
                        Building Space Distribution
                    </div>
                    {/* Distribution content kept simple for now */}
                    <div style={{ padding: '8px', color: 'var(--text-muted)', fontSize: '12px', textAlign: 'center' }}>
                        (Filtering coming soon for this view)
                    </div>
                </div>
            )}
        </div>
    )
}

export default AnalysisDashboard
