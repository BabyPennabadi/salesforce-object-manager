import React, { useState, useEffect } from 'react';
import axios from 'axios';

axios.defaults.withCredentials = true;

// Backend URL configuration from Environment Variable or fallback to localhost
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const OBJECTS = ['Account', 'Contact', 'Opportunity', 'Lead', 'Case'];

function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [selectedObject, setSelectedObject] = useState('Account');
  const [records, setRecords] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [recordName, setRecordName] = useState('');
  const [editingRecord, setEditingRecord] = useState(null);

  useEffect(() => {
    axios.get(`${API_BASE_URL}/api/status`)
      .then(res => setAuthenticated(res.data.authenticated))
      .catch(() => setAuthenticated(false));
  }, []);

  // Helper function to get record display name based on Object Type
  const getRecordDisplayName = (rec, objType) => {
    if (!rec) return 'Unnamed Record';
    if (objType === 'Case') {
      return rec.Subject || rec.CaseNumber || rec.Name || 'Case #' + rec.Id;
    }
    return rec.Name || rec.Subject || rec.LastName || 'Unnamed Record';
  };

  const fetchRecords = async (pageNum, isNewObject = false) => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/records/${selectedObject}?page=${pageNum}`);
      if (res.data.length < 20) setHasMore(false);
      
      if (isNewObject) {
        setRecords(res.data);
      } else {
        setRecords(prev => [...prev, ...res.data]);
      }
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (authenticated) {
      setPage(1);
      setHasMore(true);
      setRecords([]); // Clear old records immediately on object change
      fetchRecords(1, true);
    }
  }, [selectedObject, authenticated]);

  const handleScroll = (e) => {
    const { scrollTop, clientHeight, scrollHeight } = e.target;
    if (scrollHeight - scrollTop <= clientHeight + 10 && hasMore && !loading) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchRecords(nextPage);
    }
  };

  const handleCreateOrUpdate = async (e) => {
    e.preventDefault();
    if (!recordName.trim()) return;

    // Build payload according to selected object
    let payload = {};
    if (selectedObject === 'Case') {
      payload = { Subject: recordName };
    } else if (selectedObject === 'Contact' || selectedObject === 'Lead') {
      payload = { LastName: recordName };
    } else {
      payload = { Name: recordName };
    }

    try {
      if (editingRecord) {
        await axios.put(`${API_BASE_URL}/api/records/${selectedObject}/${editingRecord.Id}`, payload);
        setRecords(records.map(r => r.Id === editingRecord.Id ? { ...r, ...payload } : r));
        setEditingRecord(null);
      } else {
        const res = await axios.post(`${API_BASE_URL}/api/records/${selectedObject}`, payload);
        setRecords([{ Id: res.data.id, ...payload, CreatedDate: new Date().toISOString() }, ...records]);
      }
      setRecordName('');
    } catch (err) {
      alert('Operation failed: ' + err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this record?')) return;
    try {
      await axios.delete(`${API_BASE_URL}/api/records/${selectedObject}/${id}`);
      setRecords(records.filter(r => r.Id !== id));
    } catch (err) {
      alert('Delete failed: ' + err.message);
    }
  };

  if (!authenticated) {
    return (
      <div style={{ textAlign: 'center', marginTop: '100px', fontFamily: 'sans-serif' }}>
        <h2>Salesforce Management Dashboard</h2>
        <a href={`${API_BASE_URL}/auth/login`}>
          <button style={{ padding: '12px 24px', fontSize: '16px', cursor: 'pointer', backgroundColor: '#0070d2', color: '#fff', border: 'none', borderRadius: '4px' }}>
            Login with Salesforce
          </button>
        </a>
      </div>
    );
  }

  return (
    <div style={{ padding: '30px', fontFamily: 'sans-serif', maxWidth: '800px', margin: '0 auto' }}>
      <h2>Salesforce Object Manager</h2>
      
      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px' }}>
        <select 
          value={selectedObject} 
          onChange={(e) => setSelectedObject(e.target.value)}
          style={{ padding: '8px', fontSize: '16px' }}
        >
          {OBJECTS.map(obj => <option key={obj} value={obj}>{obj}</option>)}
        </select>
      </div>

      <form onSubmit={handleCreateOrUpdate} style={{ marginBottom: '20px', display: 'flex', gap: '10px' }}>
        <input 
          type="text" 
          placeholder={`Enter ${selectedObject} Name / Subject...`} 
          value={recordName} 
          onChange={(e) => setRecordName(e.target.value)}
          style={{ flex: 1, padding: '8px', fontSize: '16px' }}
        />
        <button type="submit" style={{ padding: '8px 16px', backgroundColor: '#2e844a', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
          {editingRecord ? 'Update' : 'Create'}
        </button>
        {editingRecord && (
          <button type="button" onClick={() => { setEditingRecord(null); setRecordName(''); }} style={{ padding: '8px 16px' }}>
            Cancel
          </button>
        )}
      </form>

      <div 
        onScroll={handleScroll} 
        style={{ height: '400px', overflowY: 'auto', border: '1px solid #ccc', borderRadius: '4px', padding: '10px' }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #ddd', textAlign: 'left' }}>
              <th style={{ padding: '8px' }}>Record Name / Subject</th>
              <th style={{ padding: '8px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {records.map(rec => (
              <tr key={rec.Id} style={{ borderBottom: '1px solid #eee' }}>
                <td style={{ padding: '8px' }}>{getRecordDisplayName(rec, selectedObject)}</td>
                <td style={{ padding: '8px' }}>
                  <button 
                    onClick={() => { setEditingRecord(rec); setRecordName(getRecordDisplayName(rec, selectedObject)); }}
                    style={{ marginRight: '8px', padding: '4px 8px', cursor: 'pointer' }}
                  >
                    Edit
                  </button>
                  <button 
                    onClick={() => handleDelete(rec.Id)}
                    style={{ padding: '4px 8px', color: 'red', cursor: 'pointer' }}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && <p style={{ textAlign: 'center' }}>Loading more records...</p>}
        {!hasMore && <p style={{ textAlign: 'center', color: '#888' }}>No more records available.</p>}
      </div>
    </div>
  );
}

export default App; 