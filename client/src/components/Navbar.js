import React from 'react';
import { Layout, Menu, Typography } from 'antd';
import {
  DashboardOutlined,
  UnorderedListOutlined,
  BarChartOutlined,
  UploadOutlined,
  DatabaseOutlined,
  RocketOutlined
} from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';

const { Header } = Layout;
const { Title } = Typography;

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();

      const menuItems = [
        {
          key: '/',
          icon: <DashboardOutlined />,
          label: 'Dashboard',
        },
        {
          key: '/flights',
          icon: <UnorderedListOutlined />,
          label: 'Flights',
        },
        {
          key: '/analytics',
          icon: <BarChartOutlined />,
          label: 'Analytics',
        },
        {
          key: '/upload',
          icon: <UploadOutlined />,
          label: 'Data Upload',
        },
        {
          key: '/stored-data',
          icon: <DatabaseOutlined />,
          label: 'Stored Data',
        },
      ];

  const handleMenuClick = ({ key }) => {
    navigate(key);
  };

  return (
    <Header style={{ 
      display: 'flex', 
      alignItems: 'center', 
      background: '#1f4e79',
      padding: '0 24px',
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)'
    }}>
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        marginRight: '40px' 
      }}>
        <RocketOutlined style={{ 
          fontSize: '24px', 
          color: 'white', 
          marginRight: '12px' 
        }} />
        <Title level={4} style={{ 
          color: 'white', 
          margin: 0,
          fontWeight: 'bold'
        }}>
          United Flight Difficulty Score
        </Title>
      </div>
      
      <Menu
        theme="dark"
        mode="horizontal"
        selectedKeys={[location.pathname]}
        items={menuItems}
        onClick={handleMenuClick}
        style={{ 
          flex: 1, 
          background: 'transparent',
          borderBottom: 'none'
        }}
      />
    </Header>
  );
};

export default Navbar;
