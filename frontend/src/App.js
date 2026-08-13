import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import './App.css';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'https://salesforce-object-manager-1.onrender.com';

function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [selectedObject, setSelectedObject] = useState('Account');
  const [records, setRecords] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  // Form State for Create / Edit
  const [formData, setFormData] = useState({});
  const [editingId, setEditingId] = useState(null);

  // 1. Check Authentication Status
  useEffect(() => {
    axios.get(`${BACKEND_URL}/api/status`, { withCredentials: true })
      .then(res => setAuthenticated(res.data.authenticated))
      .catch(() => setAuthenticated(false));
  }, []);

  // 2. Fetch Records with Pagination
  const fetchRecords = useCallback(async (objName, pageNum, isNewObject = false) => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await axios.get(`${BACKEND_URL}/api/records/${objName}?page=${pageNum}`, { withCredentials: true });
      if (res.data.length < 20) {
        setHasMore(false);
      }
      setRecords(prev => isNewObject ? res.data : [...prev, ...res.data]);
    } catch (err) {
      console.error('Error fetching records:', err);
    } finally {
      setLoading(false);
    }
  }, [loading]);

  useEffect(() => {
    if (authenticated) {
      setPage(1);
      setHasMore(true);
      fetchRecords(selectedObject, 1, true);
    }
  }, [selectedObject, authenticated]);

  // 3. Infinite Scroll Effect (Scroll End Pagination)
  useEffect(() => {
    const handleScroll = () => {
      if (window.innerHeight + document.documentElement.scrollTop >= document.documentElement.offsetHeight - 100) {
        if (!loading && hasMore) {
          setPage(prevPage => {
            const nextPage = prevPage + 1;
            fetchRecords(selectedObject, nextPage, false);
            return nextPage;
          });
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [selectedObject, loading, hasMore, fetchRecords]);

  // Handle Login
  const handleLogin = () => {
    window.location.href = `${BACKEND_URL}/auth/login`;
  };

  // Handle Input Changes
  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Create or Update Record
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await axios.put(`${BACKEND_URL}/api/records/${selectedObject}/${editingId}`, formData, { withCredentials: true });
        alert('Record updated successfully!');
      } else {
        await axios.post(`${BACKEND_URL}/api/records/${selectedObject}`, formData, { withCredentials: true });
        alert('Record created successfully!');
      }
      setFormData({});
      setEditingId(null);
      fetchRecords(selectedObject, 1, true);
    } catch (err) {
      alert('Operation failed: ' + err.message);
    }
  };

  // Delete Record
  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this record?')) {
      try {
        await axios.delete(`${BACKEND_URL}/api/records/${selectedObject}/${id}`, { withCredentials: true });
        setRecords(records.filter(r => r.Id !== id));
      } catch (err) {
        alert('Delete failed: ' + err.message);
      }
    }
  };

  // Edit Record Setup
  const handleEdit = (record) => {
    setEditingId(record.Id);
    setFormData(record);
  };

  if (!authenticated) {
    return (
      <div style={{ textAlign: 'center', marginTop: '100px' }}>
        <h2>Salesforce Object Manager</h2>
        <button onClick={handleLogin} style={{ padding: '10px 20px', fontSize: '16px', cursor: 'pointer' }}>
          Login with Salesforce
        </button>
      </div>
    );
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif' }}>
      <h2>Salesforce Object Manager</h2>

      {/* Object Selector Dropdown */}
      <div style={{ marginBottom: '20px' }}>
        <label><b>Select Object: </b></label>
        <select value={selectedObject} onChange={(e) => setSelectedObject(e.target.value)} style={{ padding: '8px', fontSize: '14px' }}>
          <option value="Account">Account</option>
          <option value="Contact">Contact</option>
          <option value="Opportunity">Opportunity</option>
          <option value="Lead">Lead</option>
          <option value="Case">Case</option>
        </select>
      </div>

      {/* Dynamic Form for Create / Edit */}
      <form onSubmit={handleSubmit} style={{ marginBottom: '30px', background: '#f5f5f5', padding: '15px', borderRadius: '5px' }}>
        <h4>{editingId ? `Edit ${selectedObject}` : `Create New ${selectedObject}`}</h4>
        {selectedObject === 'Account' && (
          <>
            <input name="Name" placeholder="Account Name" value={formData.Name || ''} onChange={handleInputChange} required />
            <input name="Type" placeholder="Type" value={formData.Type || ''} onChange={handleInputChange} />
            <input name="Industry" placeholder="Industry" value={formData.Industry || ''} onChange={handleInputChange} />
            <input name="Phone" placeholder="Phone" value={formData.Phone || ''} onChange={handleInputChange} />
            <input name="Rating" placeholder="Rating" value={formData.Rating || ''} onChange={handleInputChange} />
          </>
        )}
        {selectedObject === 'Contact' && (
          <>
            <input name="LastName" placeholder="Last Name" value={formData.LastName || ''} onChange={handleInputChange} required />
            <input name="FirstName" placeholder="First Name" value={formData.FirstName || ''} onChange={handleInputChange} />
            <input name="Email" placeholder="Email" value={formData.Email || ''} onChange={handleInputChange} />
            <input name="Phone" placeholder="Phone" value={formData.Phone || ''} onChange={handleInputChange} />
            <input name="Department" placeholder="Department" value={formData.Department || ''} onChange={handleInputChange} />
          </>
        )}
        {selectedObject === 'Opportunity' && (
          <>
            <input name="Name" placeholder="Opportunity Name" value={formData.Name || ''} onChange={handleInputChange} required />
            <input name="StageName" placeholder="Stage Name" value={formData.StageName || ''} onChange={handleInputChange} required />
            <input name="CloseDate" type="date" value={formData.CloseDate || ''} onChange={handleInputChange} required />
            <input name="Amount" placeholder="Amount" value={formData.Amount || ''} onChange={handleInputChange} />
            <input name="Probability" placeholder="Probability (%)" value={formData.Probability || ''} onChange={handleInputChange} />
          </>
        )}
        {selectedObject === 'Lead' && (
          <>
            <input name="LastName" placeholder="Last Name" value={formData.LastName || ''} onChange={handleInputChange} required />
            <input name="Company" placeholder="Company" value={formData.Company || ''} onChange={handleInputChange} required />
            <input name="Status" placeholder="Status" value={formData.Status || ''} onChange={handleInputChange} />
            <input name="Email" placeholder="Email" value={formData.Email || ''} onChange={handleInputChange} />
            <input name="Phone" placeholder="Phone" value={formData.Phone || ''} onChange={handleInputChange} />
          </>
        )}
        {selectedObject === 'Case' && (
          <>
            <input name="Subject" placeholder="Subject" value={formData.Subject || ''} onChange={handleInputChange} required />
            <input name="Status" placeholder="Status" value={formData.Status || ''} onChange={handleInputChange} />
            <input name="Priority" placeholder="Priority" value={formData.Priority || ''} onChange={handleInputChange} />
            <input name="Origin" placeholder="Origin" value={formData.Origin || ''} onChange={handleInputChange} />
          </>
        )}
        <button type="submit" style={{ marginLeft: '10px', padding: '5px 15px' }}>{editingId ? 'Update' : 'Create'}</button>
        {editingId && <button onClick={() => { setEditingId(null); setFormData({}); }} style={{ marginLeft: '5px' }}>Cancel</button>}
      </form>

      {/* Dynamic Records Table showing 5 Fields */}
      <table border="1" cellPadding="10" cellSpacing="0" style={{ width: '100%', textIndent: 'left', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#eaeaea' }}>
            {selectedObject === 'Account' && <><th>Name</th><th>Type</th><th>Industry</th><th>Phone</th><th>Rating</th></>}
            {selectedObject === 'Contact' && <><th>Name</th><th>Email</th><th>Phone</th><th>Title</th><th>Department</th></>}
            {selectedObject === 'Opportunity' && <><th>Name</th><th>Stage</th><th>Amount</th><th>Close Date</th><th>Probability</th></>}
            {selectedObject === 'Lead' && <><th>Name</th><th>Company</th><th>Status</th><th>Email</th><th>Phone</th></>}
            {selectedObject === 'Case' && <><th>Case Number</th><th>Subject</th><th>Status</th><th>Priority</th><th>Origin</th></>}
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {records.map(record => (
            <tr key={record.Id}>
              {selectedObject === 'Account' && <><td>{record.Name}</td><td>{record.Type || '-'}</td><td>{record.Industry || '-'}</td><td>{record.Phone || '-'}</td><td>{record.Rating || '-'}</td></>}
              {selectedObject === 'Contact' && <><td>{record.Name}</td><td>{record.Email || '-'}</td><td>{record.Phone || '-'}</td><td>{record.Title || '-'}</td><td>{record.Department || '-'}</td></>}
              {selectedObject === 'Opportunity' && <><td>{record.Name}</td><td>{record.StageName || '-'}</td><td>{record.Amount || '-'}</td><td>{record.CloseDate || '-'}</td><td>{record.Probability || '-'}</td></>}
              {selectedObject === 'Lead' && <><td>{record.Name}</td><td>{record.Company || '-'}</td><td>{record.Status || '-'}</td><td>{record.Email || '-'}</td><td>{record.Phone || '-'}</td></>}
              {selectedObject === 'Case' && <><td>{record.CaseNumber}</td><td>{record.Subject || '-'}</td><td>{record.Status || '-'}</td><td>{record.Priority || '-'}</td><td>{record.Origin || '-'}</td></>}
              <td>
                <button onClick={() => handleEdit(record)}>Edit</button>
                <button onClick={() => handleDelete(record.Id)} style={{ marginLeft: '5px', color: 'red' }}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {loading && <p style={{ textAlign: 'center', marginTop: '10px' }}>Loading more records...</p>}
      {!hasMore && <p style={{ textAlign: 'center', marginTop: '10px', color: '#777' }}>No more records to load.</p>}
    </div>
  );
}

export default App;
