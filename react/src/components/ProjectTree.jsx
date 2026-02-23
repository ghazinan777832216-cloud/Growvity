import { useState, useCallback } from 'react'
import {
    ChevronRight, ChevronDown, Folder, Map, Building2,
    Layers, Plus, Eye, EyeOff, Lock, Unlock
} from 'lucide-react'

// Icon mapping for node types
const nodeIcons = {
    project: Folder,
    site: Map,
    building: Building2,
    zone: Layers
}

function TreeNode({
    node,
    level = 0,
    selectedNode,
    onSelectNode,
    hoveredNodeUid,
    onHoverNode,
    filterCriteria,
    visibilityMap,
    onToggleVisibility,
    lockMap,
    onToggleLock
}) {
    const [isExpanded, setIsExpanded] = useState(true)

    // Use properties from parent state or defaults
    const isVisible = visibilityMap?.[node.uid] !== false; // Default true
    const isLocked = !!lockMap?.[node.uid]; // Default false

    const hasChildren = node.children && node.children.length > 0
    const isSelected = selectedNode?.uid === node.uid
    const isHovered = hoveredNodeUid === node.uid
    const Icon = nodeIcons[node.type] || Layers

    // Determine status color from properties or default
    const statusColor = node.effective_properties?.color ||
        (node.type === 'project' ? '#888' : '#4A90D9');

    // --- Power BI / Giraffe Filtering Logic ---
    let isMatch = true;
    if (filterCriteria) {
        // Example: Only match buildings of a specific type. 
        // Roots/parents (site, project) stay semi-visible for context.
        const nodeUseType = node.effective_properties?.use_type?.toLowerCase();
        const filterVal = filterCriteria.value?.toLowerCase();

        if (node.type === 'building' && nodeUseType !== filterVal) {
            isMatch = false;
        }
    }

    const handleToggle = useCallback((e) => {
        e.stopPropagation()
        setIsExpanded(!isExpanded)
    }, [isExpanded])

    const handleSelect = useCallback(() => {
        onSelectNode(node)
    }, [node, onSelectNode])

    const toggleVisibility = useCallback((e) => {
        e.stopPropagation()
        if (onToggleVisibility) onToggleVisibility(node.uid)
    }, [node.uid, onToggleVisibility])

    const toggleLock = useCallback((e) => {
        e.stopPropagation()
        if (onToggleLock) onToggleLock(node.uid)
    }, [node.uid, onToggleLock])

    const handleMouseEnter = useCallback((e) => {
        e.stopPropagation()
        if (onHoverNode) onHoverNode(node.uid)
    }, [node.uid, onHoverNode])

    const handleMouseLeave = useCallback((e) => {
        e.stopPropagation()
        if (onHoverNode) onHoverNode(null)
    }, [onHoverNode])

    return (
        <div className={`tree-node ${!isMatch ? 'filtered-out' : ''}`}>
            <div
                className={`tree-node-item ${isSelected ? 'selected' : ''} ${isHovered ? 'hovered' : ''}`}
                style={{
                    paddingLeft: `${12 + level * 16}px`,
                    opacity: !isMatch ? 0.3 : (isVisible ? 1 : 0.5),
                    transition: 'opacity 0.2s'
                }}
                onClick={handleSelect}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
            >
                {/* Toggle button */}
                <div
                    className="tree-node-toggle"
                    onClick={hasChildren ? handleToggle : undefined}
                    style={{ visibility: hasChildren ? 'visible' : 'hidden' }}
                >
                    {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </div>

                {/* Status Color Indicator */}
                <div
                    className="status-color-indicator"
                    style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        backgroundColor: statusColor,
                        marginRight: '8px'
                    }}
                ></div>

                {/* Type icon */}
                <Icon size={16} className={`tree-node-icon ${node.type}`} style={{ color: statusColor }} />

                {/* Node name */}
                <span className="tree-node-name" style={{ flex: 1 }}>{node.name}</span>

                {/* Selected/Hover indicator bar */}
                {isSelected && (
                    <div style={{
                        position: 'absolute',
                        left: 0,
                        top: '4px',
                        bottom: '4px',
                        width: '3px',
                        background: 'white',
                        borderRadius: '0 4px 4px 0'
                    }} />
                )}

                {/* Interaction Actions */}
                <div className="tree-node-actions">
                    <button
                        type="button"
                        className={`btn-icon-small ${!isVisible ? 'active' : ''}`}
                        onClick={toggleVisibility}
                        title={isVisible ? "Hide" : "Show"}
                    >
                        {isVisible ? <Eye size={12} /> : <EyeOff size={12} />}
                    </button>
                    <button
                        type="button"
                        className={`btn-icon-small ${isLocked ? 'active' : ''}`}
                        onClick={toggleLock}
                        title={isLocked ? "Unlock" : "Lock"}
                    >
                        {isLocked ? <Lock size={12} /> : <Unlock size={12} />}
                    </button>
                </div>
            </div>

            {/* Children */}
            {hasChildren && isExpanded && (
                <div className="tree-node-children">
                    {node.children.map((child) => (
                        <TreeNode
                            key={child.uid}
                            node={child}
                            level={level + 1}
                            selectedNode={selectedNode}
                            onSelectNode={onSelectNode}
                            hoveredNodeUid={hoveredNodeUid}
                            onHoverNode={onHoverNode}
                            visibilityMap={visibilityMap}
                            onToggleVisibility={onToggleVisibility}
                            lockMap={lockMap}
                            onToggleLock={onToggleLock}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}

function ProjectTree({
    project,
    selectedNode,
    onSelectNode,
    hoveredNodeUid,
    onHoverNode,
    filterCriteria,
    visibilityMap,
    onToggleVisibility,
    lockMap,
    onToggleLock
}) {
    return (
        <div className="project-tree">
            <div className="panel-header">
                <span>Project Tree</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    {filterCriteria && (
                        <span style={{
                            fontSize: '9px',
                            background: 'var(--accent-blue)',
                            color: 'white',
                            padding: '1px 4px',
                            borderRadius: '3px',
                            marginRight: '4px'
                        }}>
                            FILTERED
                        </span>
                    )}
                    <button type="button" className="btn btn-icon" style={{ padding: '2px' }} title="Expand All">
                        <Layers size={14} />
                    </button>
                    <button type="button" className="btn btn-icon" style={{ padding: '2px' }} title="Add Node">
                        <Plus size={14} />
                    </button>
                </div>
            </div>

            <div className="panel-content" style={{ padding: '8px 0' }}>
                <TreeNode
                    node={project}
                    selectedNode={selectedNode}
                    onSelectNode={onSelectNode}
                    hoveredNodeUid={hoveredNodeUid}
                    onHoverNode={onHoverNode}
                    filterCriteria={filterCriteria}
                    visibilityMap={visibilityMap}
                    onToggleVisibility={onToggleVisibility}
                    lockMap={lockMap}
                    onToggleLock={onToggleLock}
                />
            </div>
        </div>
    )
}

export default ProjectTree
