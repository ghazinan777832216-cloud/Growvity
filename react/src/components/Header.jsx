import {
    Menu, Save, Undo, Redo, Play, Settings,
    ChevronDown, Sun, Moon, HelpCircle,
    Map as MapIcon, Maximize2
} from 'lucide-react'

function Header(props) {
    const { projectName, computeStatus, onCompute } = props;
    const getStatusColor = () => {
        switch (computeStatus) {
            case 'connected': return 'connected'
            case 'computing': return 'computing'
            default: return 'disconnected'
        }
    }

    const getStatusText = () => {
        switch (computeStatus) {
            case 'connected': return 'Rhino Compute Connected'
            case 'computing': return 'Computing Geometry...'
            default: return 'Disconnected'
        }
    }

    return (
        <header className="app-header">
            {/* Logo */}
            <div className="logo">
                <div className="logo-icon"></div>
                <span>Growvity</span>
            </div>

            {/* Project name dropdown */}
            <div className="menu-item" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span>{projectName}</span>
                <ChevronDown size={14} />
            </div>

            {/* Menu bar */}
            <nav className="menu-bar">
                <div className="menu-item">File</div>
                <div className="menu-item">View</div>
                <div className="menu-item">Options</div>
                <div className="menu-item">Help</div>
            </nav>

            {/* Spacer */}
            <div style={{ flex: 1 }}></div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button className="btn btn-icon" title="Undo">
                    <Undo size={16} />
                </button>
                <button className="btn btn-icon" title="Redo">
                    <Redo size={16} />
                </button>

                <div style={{ width: '1px', height: '24px', background: 'var(--border-color)', margin: '0 8px' }}></div>

                <button
                    className="btn btn-primary"
                    onClick={onCompute}
                    disabled={computeStatus === 'computing'}
                >
                    <Play size={14} />
                    <span>Compute</span>
                </button>
            </div>

            {/* Status bar */}
            <div className="status-bar">
                <div className="status-indicator">
                    <div className={`status-dot ${getStatusColor()}`}></div>
                    <span>{getStatusText()}</span>
                </div>

                <button className="btn btn-icon" title="Settings">
                    <Settings size={16} />
                </button>
            </div>
        </header>
    )
}

export default Header
