import { useEffect, useState } from 'react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
} from 'recharts'

import './App.css'
const API = 'http://127.0.0.1:8001'

function App() {
  const [mode, setMode] = useState('login')

const [token, setToken] = useState(
  sessionStorage.getItem('trustshare_active_token') || ''
)

const [user, setUser] = useState(() => {
  const saved = sessionStorage.getItem('trustshare_active_user')
  return saved ? JSON.parse(saved) : null
})

const [accounts, setAccounts] = useState(() => {
  const saved = sessionStorage.getItem('trustshare_accounts')
  return saved ? JSON.parse(saved) : []
})
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [files, setFiles] = useState([])
  const [sharedFiles, setSharedFiles] = useState([])
  const [storageAnalytics, setStorageAnalytics] = useState(null)
  const [activityReports, setActivityReports] = useState(null)
  const [auditLogs, setAuditLogs] = useState([])
  const [adminLoading, setAdminLoading] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)

  const [recipient, setRecipient] = useState('')
  const [permission, setPermission] = useState('download')
  const [expiry, setExpiry] = useState('24')

  const [activePage, setActivePage] = useState('Overview')
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function request(path, options = {}) {
    const headers = { ...(options.headers || {}) }

    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    const response = await fetch(`${API}${path}`, {
      ...options,
      headers,
    })

    if (!response.ok) {
      let detail = `Request failed (${response.status})`

      try {
        const data = await response.json()
        detail = data.detail || detail
      } catch {
        // Keep the original error message.
      }

      throw new Error(
        Array.isArray(detail)
          ? detail.map((item) => item.msg).join(', ')
          : detail
      )
    }

    return response
  }

  async function refreshFiles() {
    const response = await request('/files')
    const data = await response.json()

    setFiles(
      Array.isArray(data)
        ? data
        : data.files || []
    )
  }

  async function refreshSharedFiles() {
    const response = await request('/shared-with-me')
    const data = await response.json()

    setSharedFiles(
      Array.isArray(data)
        ? data
        : data.shared_files || []
    )
  }
  async function loadAdminDashboard() {
  if (user?.role !== 'admin') {
    setMessage('Admin access required.')
    return
  }

  setAdminLoading(true)
  setMessage('')

  try {
    const [storageResponse, activityResponse, auditResponse] = await Promise.all([
  request('/admin/storage-analytics'),
  request('/admin/activity-reports'),
  request('/admin/audit-logs'),
])

    const storageData = await storageResponse.json()
    const activityData = await activityResponse.json()
    const auditData = await auditResponse.json()

    setStorageAnalytics(storageData)
    setActivityReports(activityData)
    setAuditLogs(auditData.audit_logs || [])
  } catch (error) {
    setMessage(error.message)
  } finally {
    setAdminLoading(false)
  }
}

  async function loadDashboard() {
    if (!token) return

    try {
      await Promise.all([
        refreshFiles(),
        refreshSharedFiles(),
      ])
    } catch (error) {
      setMessage(error.message)
    }
  }
useEffect(() => {
  if (!token) return

  request('/me')
    .then((response) => response.json())
    .then((data) => {
      setUser(data)
    })
    .catch((error) => {
      setMessage(error.message)
    })

  loadDashboard()

  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [token])
  async function handleAuth(event) {
    event.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      if (mode === 'register') {
        await fetch(`${API}/register`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            full_name: fullName,
            email,
            password,
          }),
        }).then(async (response) => {
          if (!response.ok) {
            const data = await response.json().catch(() => ({}))
            throw new Error(
              data.detail || 'Registration failed'
            )
          }
        })

        setMessage('Account created. Please log in.')
        setMode('login')
        setPassword('')
        return
      }

      const formData = new URLSearchParams()
      formData.append('username', email)
      formData.append('password', password)

      const response = await fetch(`${API}/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData,
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'Login failed'
        )
      }

      if (!data.access_token) {
        throw new Error('The server did not return an access token.')
      }

      const newAccount = {
  email,
  token: data.access_token,
  user: { email }
}

const updatedAccounts = [
  ...accounts.filter(account => account.email !== email),
  newAccount
]

setAccounts(updatedAccounts)
sessionStorage.setItem('trustshare_accounts', JSON.stringify(updatedAccounts))

sessionStorage.setItem('trustshare_active_token', data.access_token)
sessionStorage.setItem('trustshare_active_user', JSON.stringify({ email }))

setToken(data.access_token)
setUser({ email })
setMessage('')
setActivePage('Overview')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleUpload(event) {
    event.preventDefault()

    if (!selectedFile) {
      setMessage('Please select a file first.')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)

      await request('/upload', {
        method: 'POST',
        body: formData,
      })

      setSelectedFile(null)
      event.target.reset()

      await refreshFiles()
      setMessage('File shared successfully".')
      setActivePage('My Files')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  async function downloadFile(fileId, filename = 'download') {
    setMessage('')

    try {
      const response = await request(
        `/files/${fileId}/download`
      )

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()

      window.URL.revokeObjectURL(url)
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function handleShare(event) {
    event.preventDefault()

    if (!selectedFile) {
      setMessage('Select a file to share.')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      await request('/files/share', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          file_id: Number(selectedFile),
          recipient_email: recipient,
          permission,
          expires_in_hours: Number(expiry),
        }),
      })

      setMessage('File shared successfully.')
      setRecipient('')
      setSelectedFile(null)
      setActivePage('Shared by Me')
      await refreshFiles()
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }
  function switchAccount(email) {
  const selectedAccount = accounts.find(
    account => account.email === email
  )

  if (!selectedAccount) return

  sessionStorage.setItem(
    'trustshare_active_token',
    selectedAccount.token
  )

  sessionStorage.setItem(
    'trustshare_active_user',
    JSON.stringify(selectedAccount.user)
  )

  setToken(selectedAccount.token)
  setUser(selectedAccount.user)
  setFiles([])
  setSharedFiles([])
  setSelectedFile(null)
  setActivePage('Overview')
  setMessage('')
}

  function logout() {
  sessionStorage.removeItem('trustshare_active_token')
  sessionStorage.removeItem('trustshare_active_user')

  setToken('')
  setUser(null)
  setFiles([])
  setSharedFiles([])
  setSelectedFile(null)
  setPassword('')
  setMessage('')
  setMode('login')
}

  function navigateTo(page) {
    if (page === 'Admin Dashboard' && user?.role !== 'admin') {
      setMessage('Admin access required.')
      return
    }

    setActivePage(page)
    setMessage('')
    if (page === 'Admin Dashboard') {
      loadAdminDashboard()
    }

    if (page === 'Shared With Me') {
      refreshSharedFiles().catch((error) => {
        setMessage(error.message)
      })
    }

    if (page === 'My Files' || page === 'Overview') {
      refreshFiles().catch((error) => {
        setMessage(error.message)
      })
    }
  }

  const visibleFiles = files.filter((file) =>
    (file.original_filename || file.filename || '')
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  const totalBytes = files.reduce(
    (total, file) =>
      total + Number(file.size_bytes || file.size || 0),
    0
  )

  const formatSize = (bytes) => {
    const size = Number(bytes || 0)

    if (size < 1024) return `${size} B`
    if (size < 1024 * 1024) {
      return `${(size / 1024).toFixed(1)} KB`
    }

    return `${(size / (1024 * 1024)).toFixed(2)} MB`
  }

  const formatDate = (value) => {
    if (!value) return '—'

    const date = new Date(value)

    return Number.isNaN(date.getTime())
      ? '—'
      : date.toLocaleDateString()
  }

  const navigation = [
    { name: 'Overview', icon: '◫' },
    { name: 'My Files', icon: '▤' },
    { name: 'Upload', icon: '↑' },
    { name: 'Shared With Me', icon: '⇄' },
    { name: 'Shared by Me', icon: '↗' },
    { name: 'File Analytics', icon: '▥' },
    { name: 'Security', icon: '♧' },
    { name: 'Admin Dashboard', icon: '⚙' },
]
  if (!token) {
    return (
      <div className="auth-screen">
        <section className="auth-art">
          <div className="brand">
            <span className="brand-icon">T</span>
            <span>TrustShare</span>
          </div>

          <div className="art-copy">
            <span className="eyebrow">SECURE COLLABORATION</span>
            <h1>Your files.<br />Your control.</h1>
            <p>
              Securely store, share and manage your files
              with confidence.
            </p>

            <div className="security-points">
              <div><span>✓</span> Secure file sharing</div>
              <div><span>✓</span> Controlled permissions</div>
              <div><span>✓</span> Protected access</div>
            </div>
          </div>

          <p className="art-footer">
            TrustShare · Secure File Sharing Platform
          </p>
        </section>

        <section className="auth-side">
          <form className="auth-box" onSubmit={handleAuth}>
            <span className="eyebrow">
              {mode === 'login' ? 'WELCOME BACK' : 'GET STARTED'}
            </span>

            <h2>
              {mode === 'login'
                ? 'Sign in to TrustShare'
                : 'Create your account'}
            </h2>

            <p className="muted">
              {mode === 'login'
                ? 'Enter your details to access your workspace.'
                : 'Register to start sharing files securely.'}
            </p>

            {mode === 'register' && (
              <label>
                Full name
                <input
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              </label>
            )}

            <label>
              Email address
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                required
              />
            </label>

            {message && (
              <div className="notice" role="alert">
                {message}
              </div>
            )}

            <button className="primary-btn full-btn" disabled={loading}>
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
            </button>

            <p className="switch-text">
              {mode === 'login'
                ? "Don't have an account?"
                : 'Already have an account?'}
              {' '}
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login')
                  setMessage('')
                }}
              >
                {mode === 'login' ? 'Register' : 'Sign in'}
              </button>
            </p>
          </form>
        </section>
      </div>
    )
  }

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">T</span>
          <span>TrustShare</span>
        </div>

        <p className="nav-label">WORKSPACE</p>

        <nav className="nav-list">
          {navigation
  .filter((item) =>
    item.name !== 'Admin Dashboard' || user?.role === 'admin'
  )
  .map((item) => (
            <button
              key={item.name}
              className={`nav-item ${
                activePage === item.name ? 'active' : ''
              }`}
              onClick={() => navigateTo(item.name)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="secure-note">
            <span>🔒</span>
            <div>
              <strong>Secure workspace</strong>
              <small>Your files are protected.</small>
            </div>
          </div>

          <button className="nav-item logout-nav" onClick={logout}>
            <span className="nav-icon">↪</span>
            Sign out
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="dash-topbar">
          <div>
            <span className="breadcrumb">Workspace</span>
            <span className="breadcrumb-sep">/</span>
            <strong>{activePage}</strong>
          </div>

          <div className="profile">
  <span className="online-dot" />

  <span>{user?.full_name || user?.name || user?.email || 'User'}</span>

  <span className="avatar">
    {(user?.full_name || user?.name || user?.email || 'U')
      .charAt(0).toUpperCase()}
  </span>

  <select
    value={user?.email || ''}
    onChange={(e) => switchAccount(e.target.value)}
  >
    <option value="">Switch account</option>
    {accounts.map((account) => (
      <option key={account.email} value={account.email}>
        {account.email}
      </option>
    ))}
  </select>
</div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">YOUR WORKSPACE</span>
              <h1>{activePage}</h1>
              <p className="muted">
                Manage your files and collaborate securely.
              </p>
            </div>

            <button
              className="primary-btn"
              onClick={() => navigateTo('Upload')}
            >
              + Upload file
            </button>
          </div>

          {message && (
            <div className="dashboard-notice" role="status">
              <span>{message}</span>
              <button onClick={() => setMessage('')} aria-label="Dismiss">
                ×
              </button>
            </div>
          )}

          {(activePage === 'Overview' || activePage === 'My Files') && (
            <>
              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-icon blue">▤</div>
                  <span>Total files</span>
                  <strong>{files.length}</strong>
                  <small>Files in your workspace</small>
                </div>

                <div className="stat-card">
                  <div className="stat-icon violet">⇄</div>
                  <span>Shared with you</span>
                  <strong>{sharedFiles.length}</strong>
                  <small>Files received from others</small>
                </div>

                <div className="stat-card">
                  <div className="stat-icon green">▥</div>
                  <span>Storage used</span>
                  <strong>{formatSize(totalBytes)}</strong>
                  <small>Total size of your files</small>
                </div>
              </div>

              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>{activePage === 'Overview' ? 'Your files' : 'My Files'}</h2>
                    <p className="muted">
                      View and download your uploaded files.
                    </p>
                  </div>

                  <button
                    className="secondary-btn"
                    onClick={() => refreshFiles().catch((error) => setMessage(error.message))}
                  >
                    ↻ Refresh
                  </button>
                </div>

                <input
                  className="search-input"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search files..."
                />

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>File name</th>
                        <th>Size</th>
                        <th>Uploaded</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleFiles.map((file) => {
                        const id = file.id ?? file.file_id
                        const filename =
                          file.original_filename || file.filename || 'Unnamed file'

                        return (
                          <tr key={id ?? filename}>
                            <td>
                              <div className="file-type">
                                <span className="file-symbol">▤</span>
                                <span>{filename}</span>
                              </div>
                            </td>
                            <td>{formatSize(file.size_bytes ?? file.size)}</td>
                            <td>
                              {formatDate(
                                file.created_at ||
                                file.uploaded_at ||
                                file.upload_date
                              )}
                            </td>
                            <td>
                              <div className="action-buttons">
                                <button
                                  className="small-btn"
                                  onClick={() => downloadFile(id, filename)}
                                >
                                  Download
                                </button>
                                <button
                                  className="small-btn"
                                  onClick={() => {
                                    setSelectedFile(String(id))
                                    setActivePage('Share File')
                                  }}
                                >
                                  Share
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}

                      {visibleFiles.length === 0 && (
                        <tr>
                          <td colSpan="4">
                            <div className="empty-state">
                              <span>▤</span>
                              <strong>No files found</strong>
                              <p>Upload a file to get started.</p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

{activePage === 'Admin Dashboard' && (
  <section className="admin-dashboard">
    <div className="panel">
      <h2>Admin Dashboard</h2>
      <p className="muted">
        Monitor TrustShare users, storage and security activities.
      </p>

      <button
        className="primary-btn"
        onClick={loadAdminDashboard}
        disabled={adminLoading}
      >
        {adminLoading ? 'Loading...' : 'Refresh Dashboard'}
      </button>
    </div>

    {adminLoading && (
      <p className="muted">Loading admin reports...</p>
    )}

    {storageAnalytics && activityReports && (
      <>
        <h3>Storage Overview</h3>
        <div className="stats-grid">
          <div className="stat-card">
            <span>Total Files</span>
            <strong>{storageAnalytics.total_files ?? 0}</strong>
          </div>

          <div className="stat-card">
            <span>Total Storage</span>
            <strong>
              {storageAnalytics.total_storage_mb ?? 0} MB
            </strong>
          </div>

          <div className="stat-card">
            <span>Total Logins</span>
            <strong>
              {activityReports.activity_summary?.total_logins ?? 0}
            </strong>
          </div>

          <div className="stat-card">
            <span>Total Uploads</span>
            <strong>
              {activityReports.activity_summary?.total_uploads ?? 0}
            </strong>
          </div>

          <div className="stat-card">
            <span>Total Downloads</span>
            <strong>
              {activityReports.activity_summary?.total_downloads ?? 0}
            </strong>
          </div>

          <div className="stat-card">
            <span>Total Shares</span>
            <strong>
              {activityReports.activity_summary?.total_shares ?? 0}
            </strong>
          </div>
        </div>

        <section className="panel">

<div className="stats-grid">
  <section className="panel">
    <h3>Activity Summary</h3>
    <ResponsiveContainer width="100%" height={300}>
      <BarChart
        data={[
          { name: 'Logins', total: activityReports.activity_summary?.total_logins ?? 0 },
          { name: 'Uploads', total: activityReports.activity_summary?.total_uploads ?? 0 },
          { name: 'Downloads', total: activityReports.activity_summary?.total_downloads ?? 0 },
          { name: 'Shares', total: activityReports.activity_summary?.total_shares ?? 0 },
        ]}
      >
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" />
        <YAxis allowDecimals={false} />
        <Tooltip />
        <Bar dataKey="total" fill="#536dfe" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  </section>

  <section className="panel">
    <h3>User-wise Storage Usage</h3>
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={storageAnalytics.user_wise_usage || []}
          dataKey="storage_mb"
          nameKey="user_name"
          cx="50%"
          cy="50%"
          outerRadius={95}
          label
        >
          {(storageAnalytics.user_wise_usage || []).map((item, index) => (
            <Cell
              key={item.user_id}
              fill={['#536dfe', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b'][index % 5]}
            />
          ))}
        </Pie>
        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  </section>
</div>

          <h3>Security Overview</h3>
          <div className="stats-grid">
            <div className="stat-card">
              <span>Failed Login Attempts</span>
              <strong>
                {activityReports.security_summary?.failed_login_attempts ?? 0}
              </strong>
            </div>

            <div className="stat-card">
              <span>Unauthorized Access</span>
              <strong>
                {activityReports.security_summary?.unauthorized_access_attempts ?? 0}
              </strong>
            </div>

            <div className="stat-card">
              <span>Excessive Download Alerts</span>
              <strong>
                {activityReports.security_summary?.excessive_download_alerts ?? 0}
              </strong>
            </div>

            <div className="stat-card">
              <span>Unauthorized Access Alerts</span>
              <strong>
                {activityReports.security_summary?.unauthorized_access_alerts ?? 0}
              </strong>
            </div>
          </div>
        </section>

        <section className="panel">
          <h3>User-wise Storage Usage</h3>

          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Files</th>
                <th>Storage (MB)</th>
              </tr>
            </thead>

            <tbody>
              {(storageAnalytics.user_wise_usage || []).map((item) => (
                <tr key={item.user_id}>
                  <td>{item.user_name}</td>
                  <td>{item.user_email}</td>
                  <td>{item.file_count}</td>
                  <td>{item.storage_mb}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </>
    )}

<div className="panel">
  <h3>Audit History</h3>
  <p className="muted">
    Recent user activities recorded in MongoDB.
  </p>

  <div className="table-container">
    <table>
      <thead>
        <tr>
          <th>User</th>
          <th>Email</th>
          <th>Action</th>
          <th>Timestamp</th>
        </tr>
      </thead>

      <tbody>
        {auditLogs.length > 0 ? (
          auditLogs.map((log) => (
            <tr key={log.id}>
              <td>{log.user_name || 'Unknown'}</td>
              <td>{log.user_email || '-'}</td>
              <td>{log.action || '-'}</td>
              <td>
                {log.timestamp
                  ? new Date(log.timestamp).toLocaleString()
                  : '-'}
              </td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan="4">No audit records found.</td>
          </tr>
        )}
      </tbody>
    </table>
  </div>
</div>

  </section>
)}


          {activePage === 'Upload' && (
            <section className="panel form-panel">
              <h2>Upload a file</h2>
              <p className="muted">
                Choose a file to upload to your secure workspace.
              </p>

              <form onSubmit={handleUpload}>
                <label className="dropzone">
                  <span className="upload-symbol">↑</span>
                  <strong>
                    {selectedFile
                      ? selectedFile.name
                      : 'Choose a file from your computer'}
                  </strong>
                  <small>Click below to select your file</small>
                  <input
                    type="file"
                    onChange={(event) =>
                      setSelectedFile(event.target.files?.[0] || null)
                    }
                  />
                </label>

                <button
                  className="primary-btn"
                  disabled={loading || !selectedFile}
                >
                  {loading ? 'Uploading...' : 'Upload file'}
                </button>
              </form>
            </section>
          )}

          {activePage === 'Share File' && (
            <section className="panel form-panel">
              <h2>Share a file</h2>
              <p className="muted">
                Choose a file, recipient and access permission.
              </p>

              <form onSubmit={handleShare}>
                <label>
                  Select file
                  <select
                    value={selectedFile || ''}
                    onChange={(event) => setSelectedFile(event.target.value)}
                    required
                  >
                    <option value="">Choose a file</option>
                    {files.map((file) => {
                      const id = file.id ?? file.file_id
                      return (
                        <option key={id} value={id}>
                          {file.original_filename || file.filename || `File ${id}`}
                        </option>
                      )
                    })}
                  </select>
                </label>

                <label>
                  Recipient email
                  <input
                    type="email"
                    value={recipient}
                    onChange={(event) => setRecipient(event.target.value)}
                    placeholder="recipient@example.com"
                    required
                  />
                </label>

                <div className="form-grid">
                  <label>
                    Permission
                    <select
                      value={permission}
                      onChange={(event) => setPermission(event.target.value)}
                    >
                      <option value="view">View</option>
                      <option value="download">Download</option>
                    </select>
                  </label>

                  <label>
                    Link expiry
                    <select
                      value={expiry}
                      onChange={(event) => setExpiry(event.target.value)}
                    >
                      <option value="1">1 hour</option>
                      <option value="24">24 hours</option>
                      <option value="72">3 days</option>
                      <option value="168">7 days</option>
                    </select>
                  </label>
                </div>

                <button
                  className="primary-btn"
                  disabled={loading || files.length === 0}
                >
                  {loading ? 'Sharing...' : 'Share file'}
                </button>
              </form>
            </section>
          )}

          {activePage === 'Shared With Me' && (
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Shared with me</h2>
                  <p className="muted">
                    Files other users have shared with your account.
                  </p>
                </div>

                <button
                  className="secondary-btn"
                  onClick={() =>
                    refreshSharedFiles().catch((error) => setMessage(error.message))
                  }
                >
                  ↻ Refresh
                </button>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>File</th>
                      <th>Permission</th>
                      <th>Shared on</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sharedFiles.map((item, index) => {
                      const fileId = item.file_id ?? item.id
                      const filename =
                        item.original_filename ||
                        item.filename ||
                        item.file?.original_filename ||
                        `Shared file ${fileId ?? index + 1}`

                      return (
                        <tr key={item.id ?? `${fileId}-${index}`}>
                          <td>{filename}</td>
                          <td>
                            <span className="permission-tag">
                              {item.permission || 'view'}
                            </span>
                          </td>
                          <td>{formatDate(item.created_at)}</td>
                          <td>
                            <button
                              className="small-btn"
                              onClick={() => downloadFile(fileId, filename)}
                              disabled={item.permission === 'view'}
                            >
                              Download
                            </button>
                          </td>
                        </tr>
                      )
                    })}

                    {sharedFiles.length === 0 && (
                      <tr>
                        <td colSpan="4">
                          <div className="empty-state">
                            <span>⇄</span>
                            <strong>No shared files yet</strong>
                            <p>Files shared with you will appear here.</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activePage === 'Shared by Me' && (
            <section className="panel">
              <h2>Shared by me</h2>
              <p className="muted">
                Use Share File to share one of your files with another registered user.
              </p>
              <button
                className="primary-btn"
                onClick={() => navigateTo('Share File')}
              >
                Share a file
              </button>
            </section>
          )}


{activePage === 'File Analytics' && (
  <>
    {/* STATISTICS CARDS */}
    <div className="stats-grid">
      <div className="stat-card">
        <div className="stat-icon blue">▤</div>
        <span>Total files</span>
        <strong>{files.length}</strong>
        <small>Currently uploaded</small>
      </div>

      <div className="stat-card">
        <div className="stat-icon violet">⇄</div>
        <span>Shared with you</span>
        <strong>{sharedFiles.length}</strong>
        <small>Received files</small>
      </div>

      <div className="stat-card">
        <div className="stat-icon green">▥</div>
        <span>Storage used</span>
        <strong>{formatSize(totalBytes)}</strong>
        <small>Combined file size</small>
      </div>
    </div>

    {/* CHART DATA */}
    {(() => {
      const getFileName = (file) =>
        file.original_filename || file.filename || 'File'

      const getFileSize = (file) =>
        Number(file.size_bytes ?? file.size ?? 0)

      const fileTypeData = Object.entries(
        files.reduce((counts, file) => {
          const filename = getFileName(file)
          const extension = filename.includes('.')
            ? filename.split('.').pop().toUpperCase()
            : 'OTHER'

          counts[extension] = (counts[extension] || 0) + 1
          return counts
        }, {})
      ).map(([name, value]) => ({ name, value }))

      const largestFiles = [...files]
        .sort((a, b) => getFileSize(b) - getFileSize(a))
        .slice(0, 5)
        .map((file) => ({
          name: getFileName(file),
          size: getFileSize(file) / 1024,
        }))

      const uploadDates = Object.entries(
        files.reduce((counts, file) => {
          const dateValue =
            file.created_at || file.uploaded_at || file.upload_date

          if (dateValue) {
            const date = new Date(dateValue)

            if (!Number.isNaN(date.getTime())) {
              const day = date.toLocaleDateString()
              counts[day] = (counts[day] || 0) + 1
            }
          }

          return counts
        }, {})
      )
        .map(([date, uploads]) => ({ date, uploads }))
        .sort((a, b) => new Date(a.date) - new Date(b.date))

      const COLORS = [
        '#4f8cff',
        '#8b5cf6',
        '#10b981',
        '#f59e0b',
        '#ef4444',
        '#06b6d4',
      ]

      return (
        <div className="analytics-grid">

          {/* DONUT CHART */}
          <section className="analytics-card">
            <h2>File type distribution</h2>

            {fileTypeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={fileTypeData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={3}
                    label
                  >
                    {fileTypeData.map((item, index) => (
                      <Cell
                        key={item.name}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="muted">
                Upload files to see file types.
              </p>
            )}
          </section>

          {/* VERTICAL BAR CHART */}
          <section className="analytics-card">
            <h2>Storage by file</h2>

            {largestFiles.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={largestFiles}
                  margin={{ top: 10, right: 15, bottom: 45, left: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    angle={-25}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis />
                  <Tooltip
                    formatter={(value) =>
                      `${Number(value).toFixed(2)} KB`
                    }
                  />
                  <Bar
                    dataKey="size"
                    fill="#4f8cff"
                    name="Storage (KB)"
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="muted">
                No storage data available.
              </p>
            )}
          </section>

          {/* LINE CHART */}
          <section className="analytics-card">
            <h2>Upload activity over time</h2>

            {uploadDates.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={uploadDates}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="uploads"
                    stroke="#8b5cf6"
                    strokeWidth={3}
                    activeDot={{ r: 7 }}
                    name="Uploads"
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="muted">
                Upload date information is not available for these files.
              </p>
            )}
          </section>

          {/* HORIZONTAL BAR CHART */}
          <section className="analytics-card">
            <h2>Largest files</h2>

            {largestFiles.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  layout="vertical"
                  data={largestFiles}
                  margin={{ top: 10, right: 20, left: 15, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                  />
                  <Tooltip
                    formatter={(value) =>
                      `${Number(value).toFixed(2)} KB`
                    }
                  />
                  <Bar
                    dataKey="size"
                    fill="#10b981"
                    name="File size (KB)"
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="muted">
                No file data available yet.
              </p>
            )}
          </section>

          {/* STORAGE SUMMARY */}
          <section className="analytics-card">
            <h2>Storage usage</h2>

            <div className="chart-label">
              <span>Total storage used</span>
              <strong>{formatSize(totalBytes)}</strong>
            </div>

            <p className="muted">
              Storage occupied by {files.length} uploaded file(s).
            </p>
          </section>

        </div>
      )
    })()}
  </>
)}
          {activePage === 'Security' && (
            <div className="security-page">
              <div className="security-heading">
                <div className="security-heading-icon">🛡️</div>
                <div>
                  <h1>Security</h1>
                  <p>Your files and account security information.</p>
                </div>
              </div>

              <div className="security-feature-grid">
                {[
                  {
                    icon: '🔒',
                    title: 'AES-256 Encryption',
                    description: 'Files are protected using encryption before storage.',

                  },
                  {
                    icon: '🌐',
                    title: 'HTTPS/TLS Communication',
                    description: 'Secure communication using HTTPS/TLS.',

                  },
                  {
                    icon: '🔑',
                    title: 'JWT Authentication',
                    description: 'Token-based authentication for protected API access.',

                  },
                  {
                    icon: '👥',
                    title: 'OAuth2 Authentication',
                    description: 'OAuth2-based authentication support.',

                  },
                  {
                    icon: '👤',
                    title: 'Role-Based Access Control',
                    description: 'User roles and file permissions control access.',

                  },
                  {
                    icon: '🔗',
                    title: 'Temporary Share Links',
                    description: 'Time-limited access to shared files.',

                  },
                  {
                    icon: '⬇️',
                    title: 'Download Tracking',
                    description: 'Track file download activity.',

                  },
                  {
                    icon: '📋',
                    title: 'Audit Logging',
                    description: 'Maintain records of important user activities.',

                  },
                  {
                    icon: '⚙️',
                    title: 'Secure Token Generation',
                    description: 'Generate secure tokens for user authentication.',

                  },
                  {
                    icon: '🔄',
                    title: 'Key Rotation',
                    description: 'Periodically update encryption keys.',

                  }
                ].map((item, index) => (
                  <div className="security-feature-card" key={index}>
                    <div className="security-card-top">
                      <span className="security-feature-icon">{item.icon}</span>
                      <span
                        className={`security-feature-status ${
                          item.status === 'Implemented'
                            ? 'status-active'
                            : 'status-review'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    <span className="security-learn-more">Learn More →</span>
                  </div>
                ))}
              </div>

              <div className="security-protection-panel">
                <h2>How one file is protected</h2>
                <p>
                  TrustShare uses user authentication, file access permissions and
                  encryption features to help protect shared files.
                </p>
                <div className="security-protection-steps">
                  <span>1. User Login</span>
                  <span>2. File Upload</span>
                  <span>3. Encryption</span>
                  <span>4. Secure Sharing</span>
                  <span>5. Authorized Download</span>
                </div>
              </div>
            </div>
          )}



          <footer>
            TrustShare · Secure File Sharing &amp; Digital Collaboration
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App
