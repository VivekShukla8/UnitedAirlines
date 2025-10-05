import React, { useState } from 'react';
import { 
  Card, 
  Upload, 
  Button, 
  Select, 
  Typography, 
  Row, 
  Col, 
  Progress,
  List,
  Tag,
  Alert,
  Space,
  Divider,
  App
} from 'antd';
import { 
  InboxOutlined, 
  UploadOutlined, 
  CheckCircleOutlined,
  ExclamationCircleOutlined
} from '@ant-design/icons';
import axios from 'axios';

const { Title, Text } = Typography;
const { Dragger } = Upload;
const { Option } = Select;

const DataUpload = () => {
  const { message } = App.useApp();
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadResults, setUploadResults] = useState(() => {
    // Load from localStorage on component mount
    const saved = localStorage.getItem('uploadResults');
    return saved ? JSON.parse(saved) : [];
  });
  const [selectedDataType, setSelectedDataType] = useState('flights');

  const dataTypes = [
    { value: 'flights', label: 'Flight Level Data', description: 'Main flight information and schedules' },
    { value: 'pnr', label: 'PNR Flight Level Data', description: 'Passenger name record data' },
    { value: 'pnr-remarks', label: 'PNR Remark Level Data', description: 'Special service requests' },
    { value: 'bags', label: 'Bag Level Data', description: 'Baggage information' },
    { value: 'airports', label: 'Airports Data', description: 'Airport information' },
  ];

  const uploadProps = {
    name: 'file',
    multiple: false,
    accept: '.csv',
    beforeUpload: (file) => {
      const isCSV = file.type === 'text/csv' || file.name.endsWith('.csv');
      if (!isCSV) {
        message.error('You can only upload CSV files!');
        return false;
      }
      const isLt50M = file.size / 1024 / 1024 < 50;
      if (!isLt50M) {
        message.error('File must be smaller than 50MB!');
        return false;
      }
      return true;
    },
    customRequest: async ({ file, onSuccess, onError }) => {
      try {
        setUploading(true);
        setUploadProgress(0);

        const formData = new FormData();
        formData.append('file', file);
        formData.append('dataType', selectedDataType);

        // Simulate progress
        const progressInterval = setInterval(() => {
          setUploadProgress(prev => {
            if (prev >= 90) {
              clearInterval(progressInterval);
              return prev;
            }
            return prev + 10;
          });
        }, 200);

        const response = await axios.post('/api/json-upload/csv-json', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          onUploadProgress: (progressEvent) => {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(percentCompleted);
          },
        });

        clearInterval(progressInterval);
        setUploadProgress(100);

        const result = {
          id: Date.now(),
          dataType: selectedDataType,
          fileName: file.name,
          status: 'success',
          recordsProcessed: response.data.recordCount,
          recordsInserted: response.data.recordCount,
          errors: 0,
          documentId: response.data.documentId,
          timestamp: new Date().toLocaleString(),
        };

        const newResults = [result, ...uploadResults];
        setUploadResults(newResults);
        localStorage.setItem('uploadResults', JSON.stringify(newResults));
        message.success(`${response.data.recordCount} records stored as JSON in MongoDB!`);
        onSuccess(response.data);
      } catch (error) {
        console.error('Upload error:', error);
        const result = {
          id: Date.now(),
          dataType: selectedDataType,
          fileName: file.name,
          status: 'error',
          error: error.response?.data?.error || 'Upload failed',
          timestamp: new Date().toLocaleString(),
        };
        const newResults = [result, ...uploadResults];
        setUploadResults(newResults);
        localStorage.setItem('uploadResults', JSON.stringify(newResults));
        message.error('Upload failed!');
        onError(error);
      } finally {
        setUploading(false);
        setUploadProgress(0);
      }
    },
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return <CheckCircleOutlined style={{ color: '#52c41a' }} />;
      case 'error':
        return <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />;
      default:
        return null;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'success':
        return 'success';
      case 'error':
        return 'error';
      default:
        return 'default';
    }
  };

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <Title level={2}>Data Upload</Title>
        <Text type="secondary">
          Upload CSV files to import flight data into the system. Each file type has specific requirements.
        </Text>
      </div>

      <Row gutter={[24, 24]}>
        <Col xs={24} lg={12}>
          <Card title="Upload Data" className="dashboard-card">
            <Space direction="vertical" style={{ width: '100%' }}>
              <div>
                <Text strong>Select Data Type:</Text>
                <Select
                  value={selectedDataType}
                  onChange={setSelectedDataType}
                  style={{ width: '100%', marginTop: '8px' }}
                  size="large"
                >
                  {dataTypes.map(type => (
                    <Option key={type.value} value={type.value}>
                      {type.label}
                    </Option>
                  ))}
                </Select>
                <Text type="secondary" style={{ fontSize: '12px', display: 'block', marginTop: '4px' }}>
                  {dataTypes.find(t => t.value === selectedDataType)?.description}
                </Text>
              </div>

              <Divider />

              <Dragger {...uploadProps} disabled={uploading}>
                <p className="ant-upload-drag-icon">
                  <InboxOutlined />
                </p>
                <p className="ant-upload-text">
                  Click or drag CSV file to this area to upload
                </p>
                <p className="ant-upload-hint">
                  Support for single CSV file upload. File size limit: 50MB
                </p>
              </Dragger>

              {uploading && (
                <div>
                  <Text>Uploading...</Text>
                  <Progress percent={uploadProgress} status="active" />
                </div>
              )}
            </Space>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card 
            title={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Upload History</span>
                {uploadResults.length > 0 && (
                  <Button 
                    size="small" 
                    onClick={() => {
                      setUploadResults([]);
                      localStorage.removeItem('uploadResults');
                    }}
                  >
                    Clear History
                  </Button>
                )}
              </div>
            } 
            className="dashboard-card"
          >
            {uploadResults.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
                <UploadOutlined style={{ fontSize: '48px', marginBottom: '16px' }} />
                <div>No uploads yet</div>
              </div>
            ) : (
              <List
                dataSource={uploadResults}
                renderItem={(item) => (
                  <List.Item>
                    <List.Item.Meta
                      avatar={getStatusIcon(item.status)}
                      title={
                        <Space>
                          <Text strong>{item.fileName}</Text>
                          <Tag color={getStatusColor(item.status)}>
                            {item.status.toUpperCase()}
                          </Tag>
                        </Space>
                      }
                      description={
                        <div>
                          <div style={{ fontSize: '12px', color: '#666', marginBottom: '4px' }}>
                            {item.timestamp} • {dataTypes.find(t => t.value === item.dataType)?.label}
                          </div>
                          {item.status === 'success' ? (
                            <div style={{ fontSize: '12px' }}>
                              <Text type="success">
                                {item.recordsInserted} records imported
                              </Text>
                              {item.recordsProcessed !== item.recordsInserted && (
                                <Text type="warning" style={{ marginLeft: '8px' }}>
                                  ({item.recordsProcessed - item.recordsInserted} errors)
                                </Text>
                              )}
                            </div>
                          ) : (
                            <div style={{ fontSize: '12px', color: '#ff4d4f' }}>
                              {item.error}
                            </div>
                          )}
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>

      <Card title="Data Requirements" style={{ marginTop: '24px' }}>
        <Row gutter={[16, 16]}>
          {dataTypes.map(type => (
            <Col xs={24} md={12} key={type.value}>
              <Card size="small" title={type.label}>
                <Text type="secondary">{type.description}</Text>
                <div style={{ marginTop: '8px' }}>
                  <Text strong>Required Columns:</Text>
                  <ul style={{ fontSize: '12px', marginTop: '4px' }}>
                    {getRequiredColumns(type.value).map((col, index) => (
                      <li key={index}>{col}</li>
                    ))}
                  </ul>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      </Card>

      <Alert
        message="Important Notes"
        description={
          <ul style={{ margin: 0, paddingLeft: '20px' }}>
            <li>Ensure CSV files have proper headers matching the data dictionary</li>
            <li>Date formats should be in ISO format (YYYY-MM-DD) or standard datetime format</li>
            <li>Upload files in the correct order: Airports → Flights → PNR → PNR Remarks → Bags</li>
            <li>Large files may take several minutes to process</li>
            <li>Duplicate records will be skipped during import</li>
          </ul>
        }
        type="info"
        showIcon
        style={{ marginTop: '24px' }}
      />
    </div>
  );
};

const getRequiredColumns = (dataType) => {
  const columns = {
    flights: [
      'company_id', 'flight_number', 'scheduled_departure_date_local',
      'scheduled_departure_station_code', 'scheduled_arrival_station_code',
      'scheduled_departure_datetime_local', 'scheduled_arrival_datetime_local',
      'actual_departure_datetime_local', 'actual_arrival_datetime_local',
      'total_seats', 'fleet_type', 'carrier',
      'scheduled_ground_time_minutes', 'actual_ground_time_minutes', 'minimum_turn_minutes'
    ],
    pnr: [
      'company_id', 'flight_number', 'scheduled_departure_date_local',
      'scheduled_departure_station_code', 'scheduled_arrival_station_code',
      'record_locator', 'pnr_creation_date', 'total_pax',
      'is_child', 'basic_economy_pax', 'is_stroller_user', 'lap_child_count'
    ],
    'pnr-remarks': [
      'record_locator', 'pnr_creation_date', 'flight_number', 'special_service_request'
    ],
    bags: [
      'company_id', 'flight_number', 'scheduled_departure_date_local',
      'scheduled_departure_station_code', 'scheduled_arrival_station_code',
      'bag_tag_unique_number', 'bag_tag_issue_date', 'bag_type'
    ],
    airports: [
      'airport_iata_code', 'iso_country_code'
    ]
  };
  return columns[dataType] || [];
};

export default DataUpload;
