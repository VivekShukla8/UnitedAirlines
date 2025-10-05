import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Layout, ConfigProvider, App as AntApp } from 'antd';
import 'antd/dist/reset.css';
import './App.css';

// Components
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import FlightList from './pages/FlightList';
import Analytics from './pages/Analytics';
import DataUpload from './pages/DataUpload';
import StoredData from './pages/StoredData';
import FlightDetails from './pages/FlightDetails';

const { Content } = Layout;

function App() {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#1f4e79',
          colorSuccess: '#52c41a',
          colorWarning: '#faad14',
          colorError: '#ff4d4f',
        },
      }}
    >
      <AntApp>
        <Router>
          <Layout style={{ minHeight: '100vh' }}>
            <Navbar />
            <Layout>
              <Content style={{ padding: '24px', background: '#f0f2f5' }}>
                    <Routes>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/flights" element={<FlightList />} />
                      <Route path="/flights/:id" element={<FlightDetails />} />
                      <Route path="/analytics" element={<Analytics />} />
                      <Route path="/upload" element={<DataUpload />} />
                      <Route path="/stored-data" element={<StoredData />} />
                    </Routes>
              </Content>
            </Layout>
          </Layout>
        </Router>
      </AntApp>
    </ConfigProvider>
  );
}

export default App;
