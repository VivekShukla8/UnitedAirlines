import React, { useState, useEffect } from 'react';
import { 
  Card, 
  Table, 
  Button, 
  Select, 
  Typography, 
  Tag, 
  Space,
  Modal,
  List,
  Statistic,
  Row,
  Col,
  message
} from 'antd';
import { 
  EyeOutlined, 
  DeleteOutlined, 
  DownloadOutlined,
  DatabaseOutlined
} from '@ant-design/icons';
import axios from 'axios';
import moment from 'moment';
import DataProcessor from '../components/DataProcessor';

const { Title, Text } = Typography;
const { Option } = Select;

const StoredData = () => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [selectedDataType, setSelectedDataType] = useState('flights');
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [selectedData, setSelectedData] = useState(null);
  const [rawData, setRawData] = useState([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });

  useEffect(() => {
    fetchStoredData();
  }, [selectedDataType, pagination.current, pagination.pageSize]);

  const fetchStoredData = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`/api/json-upload/data/${selectedDataType}`, {
        params: {
          limit: pagination.pageSize,
          offset: (pagination.current - 1) * pagination.pageSize
        }
      });

      setData(response.data.data);
      setPagination(prev => ({ ...prev, total: response.data.total }));
    } catch (error) {
      console.error('Error fetching stored data:', error);
      message.error('Failed to fetch stored data');
    } finally {
      setLoading(false);
    }
  };

  const handleViewData = async (record) => {
    try {
      setViewModalVisible(true);
      setSelectedData(record);
      
      const response = await axios.get(`/api/json-upload/data/${selectedDataType}/${record._id}`, {
        params: {
          limit: 50,
          offset: 0
        }
      });

      setRawData(response.data.data);
    } catch (error) {
      console.error('Error fetching raw data:', error);
      message.error('Failed to fetch raw data');
    }
  };

  const handleDeleteData = async (record) => {
    try {
      await axios.delete(`/api/json-upload/data/${record._id}`);
      message.success('Data deleted successfully');
      fetchStoredData();
    } catch (error) {
      console.error('Error deleting data:', error);
      message.error('Failed to delete data');
    }
  };

  const handleDownloadData = async (record) => {
    try {
      const response = await axios.get(`/api/json-upload/data/${selectedDataType}/${record._id}`, {
        params: {
          limit: 10000, // Get all data
          offset: 0
        }
      });

      // Convert to CSV format
      const csvContent = convertToCSV(response.data.data);
      downloadCSV(csvContent, `${record.fileName}_export.csv`);
    } catch (error) {
      console.error('Error downloading data:', error);
      message.error('Failed to download data');
    }
  };

  const convertToCSV = (data) => {
    if (data.length === 0) return '';
    
    const headers = Object.keys(data[0]);
    const csvRows = [
      headers.join(','),
      ...data.map(row => 
        headers.map(header => {
          const value = row[header];
          return typeof value === 'string' && value.includes(',') ? `"${value}"` : value;
        }).join(',')
      )
    ];
    
    return csvRows.join('\n');
  };

  const downloadCSV = (content, filename) => {
    const blob = new Blob([content], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const columns = [
    {
      title: 'File Name',
      dataIndex: 'fileName',
      key: 'fileName',
      render: (text) => (
        <Text strong>{text}</Text>
      ),
    },
    {
      title: 'Data Type',
      dataIndex: 'dataType',
      key: 'dataType',
      render: (type) => (
        <Tag color="blue">{type}</Tag>
      ),
    },
    {
      title: 'Records',
      dataIndex: 'recordCount',
      key: 'recordCount',
      render: (count) => (
        <Statistic value={count} valueStyle={{ fontSize: '16px' }} />
      ),
    },
    {
      title: 'Upload Date',
      dataIndex: 'uploadDate',
      key: 'uploadDate',
      render: (date) => moment(date).format('MMM DD, YYYY HH:mm'),
    },
    {
      title: 'File Size',
      dataIndex: 'metadata',
      key: 'fileSize',
      render: (metadata) => (
        <Text>{((metadata?.fileSize || 0) / 1024).toFixed(1)} KB</Text>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (record) => (
        <Space>
          <Button 
            type="primary" 
            icon={<EyeOutlined />} 
            size="small"
            onClick={() => handleViewData(record)}
          >
            View
          </Button>
          <Button 
            type="default" 
            icon={<DownloadOutlined />} 
            size="small"
            onClick={() => handleDownloadData(record)}
          >
            Download
          </Button>
          <Button 
            type="default" 
            danger
            icon={<DeleteOutlined />} 
            size="small"
            onClick={() => handleDeleteData(record)}
          >
            Delete
          </Button>
        </Space>
      ),
    },
  ];

  const dataTypeOptions = [
    { value: 'flights', label: 'Flight Level Data' },
    { value: 'pnr', label: 'PNR Flight Level Data' },
    { value: 'pnr-remarks', label: 'PNR Remark Level Data' },
    { value: 'bags', label: 'Bag Level Data' },
    { value: 'airports', label: 'Airports Data' },
  ];

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <Title level={2}>
          <DatabaseOutlined /> Stored Data in MongoDB
        </Title>
        <Text type="secondary">
          View and manage CSV data stored as JSON in MongoDB
        </Text>
      </div>

      <div style={{ marginBottom: '24px' }}>
        <DataProcessor />
      </div>

      <Card style={{ marginBottom: '24px' }}>
        <Row gutter={[16, 16]} align="middle">
          <Col>
            <Text strong>Data Type:</Text>
          </Col>
          <Col>
            <Select
              value={selectedDataType}
              onChange={setSelectedDataType}
              style={{ width: 200 }}
            >
              {dataTypeOptions.map(option => (
                <Option key={option.value} value={option.value}>
                  {option.label}
                </Option>
              ))}
            </Select>
          </Col>
        </Row>
      </Card>

      <Card>
        <Table
          columns={columns}
          dataSource={data}
          loading={loading}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) => 
              `${range[0]}-${range[1]} of ${total} files`,
          }}
          onChange={(pagination) => setPagination(pagination)}
          rowKey="_id"
        />
      </Card>

      <Modal
        title={`Raw Data - ${selectedData?.fileName}`}
        open={viewModalVisible}
        onCancel={() => setViewModalVisible(false)}
        width={1200}
        footer={[
          <Button key="close" onClick={() => setViewModalVisible(false)}>
            Close
          </Button>
        ]}
      >
        <div style={{ maxHeight: '500px', overflow: 'auto' }}>
          <List
            dataSource={rawData}
            renderItem={(item, index) => (
              <List.Item>
                <div style={{ width: '100%' }}>
                  <Text strong>Record {index + 1}:</Text>
                  <pre style={{ 
                    background: '#f5f5f5', 
                    padding: '8px', 
                    borderRadius: '4px',
                    marginTop: '4px',
                    fontSize: '12px',
                    overflow: 'auto'
                  }}>
                    {JSON.stringify(item, null, 2)}
                  </pre>
                </div>
              </List.Item>
            )}
          />
        </div>
      </Modal>
    </div>
  );
};

export default StoredData;
