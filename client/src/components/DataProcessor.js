import React, { useState, useEffect } from 'react';
import { 
  Card, 
  Button, 
  Typography, 
  Row, 
  Col, 
  Statistic, 
  Alert, 
  Spin,
  Space,
  Divider
} from 'antd';
import { 
  PlayCircleOutlined, 
  DatabaseOutlined, 
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
  DeleteOutlined,
  CalculatorOutlined
} from '@ant-design/icons';
import axios from 'axios';

const { Title, Text } = Typography;

const DataProcessor = () => {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/process-data/status');
      setStatus(response.data.status);
    } catch (error) {
      console.error('Error fetching status:', error);
      setMessage('Failed to fetch processing status');
    } finally {
      setLoading(false);
    }
  };

  const processAllData = async () => {
    try {
      setProcessing(true);
      setMessage('Processing stored data...');
      
      const response = await axios.post('/api/process-data/process-all');
      
      setMessage(`Successfully processed ${response.data.totalProcessed} records with ${response.data.totalErrors} errors`);
      await fetchStatus(); // Refresh status
    } catch (error) {
      console.error('Error processing data:', error);
      setMessage('Failed to process data');
    } finally {
      setProcessing(false);
    }
  };

  const clearAllData = async () => {
    try {
      setLoading(true);
      setMessage('Clearing processed data...');
      
      await axios.delete('/api/process-data/clear-all');
      
      setMessage('All processed data cleared successfully');
      await fetchStatus(); // Refresh status
    } catch (error) {
      console.error('Error clearing data:', error);
      setMessage('Failed to clear data');
    } finally {
      setLoading(false);
    }
  };

  const calculateDifficultyScores = async () => {
    try {
      setLoading(true);
      const response = await axios.post('/api/flights/calculate-difficulty-scores');
      console.log('Difficulty scores calculated:', response.data);
      setMessage(`Successfully calculated difficulty scores for ${response.data.totalProcessed} flights!`);
      // Refresh status after calculation
      await fetchStatus();
    } catch (error) {
      console.error('Error calculating difficulty scores:', error);
      setMessage('Failed to calculate difficulty scores');
    } finally {
      setLoading(false);
    }
  };

  const debugData = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/process-data/debug-data');
      console.log('Debug data:', response.data);
      setMessage(`Debug info: ${JSON.stringify(response.data, null, 2)}`);
    } catch (error) {
      console.error('Error getting debug data:', error);
      setMessage('Failed to get debug data');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Card>
        <div style={{ marginBottom: '24px' }}>
          <Title level={3}>
            <DatabaseOutlined /> Data Processor
          </Title>
          <Text type="secondary">
            Process stored JSON data into individual collections for dashboard functionality
          </Text>
        </div>

        {message && (
          <Alert
            message={message}
            type={message.includes('Success') ? 'success' : 'error'}
            style={{ marginBottom: '16px' }}
            closable
            onClose={() => setMessage('')}
          />
        )}

        <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
          <Col xs={24} sm={8}>
            <Card size="small">
              <Statistic
                title="Stored JSON Files"
                value={status?.uploadedData || 0}
                prefix={<DatabaseOutlined />}
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={8}>
            <Card size="small">
              <Statistic
                title="Processed Flights"
                value={status?.flights || 0}
                prefix={<CheckCircleOutlined />}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={8}>
            <Card size="small">
              <Statistic
                title="Processed PNRs"
                value={status?.pnr || 0}
                prefix={<CheckCircleOutlined />}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
          <Col xs={24} sm={8}>
            <Card size="small">
              <Statistic
                title="Processed Remarks"
                value={status?.pnrRemarks || 0}
                prefix={<CheckCircleOutlined />}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={8}>
            <Card size="small">
              <Statistic
                title="Processed Bags"
                value={status?.bags || 0}
                prefix={<CheckCircleOutlined />}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={8}>
            <Card size="small">
              <Statistic
                title="Processed Airports"
                value={status?.airports || 0}
                prefix={<CheckCircleOutlined />}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
        </Row>

        <Divider />

        <Space size="large">
          <Button
            type="primary"
            icon={<PlayCircleOutlined />}
            size="large"
            loading={processing}
            onClick={processAllData}
            disabled={!status?.uploadedData || status.uploadedData === 0}
          >
            Process All Data
          </Button>

          <Button
            type="primary"
            icon={<CalculatorOutlined />}
            size="large"
            onClick={calculateDifficultyScores}
            loading={loading}
            disabled={!status?.flights || status.flights === 0}
            style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
          >
            Calculate Difficulty Scores
          </Button>

          <Button
            icon={<ReloadOutlined />}
            size="large"
            onClick={fetchStatus}
            loading={loading}
          >
            Refresh Status
          </Button>

          <Button
            type="default"
            icon={<DatabaseOutlined />}
            size="large"
            onClick={debugData}
            loading={loading}
          >
            Debug Data
          </Button>

          <Button
            type="default"
            danger
            icon={<DeleteOutlined />}
            size="large"
            onClick={clearAllData}
            loading={loading}
            disabled={!status?.flights || status.flights === 0}
          >
            Clear Processed Data
          </Button>
        </Space>

        <div style={{ marginTop: '16px' }}>
          <Text type="secondary">
            <strong>Note:</strong> After uploading CSV files, click "Process All Data" to populate the individual collections. 
            This will enable dashboard charts, analytics, and flight difficulty scoring.
          </Text>
        </div>
      </Card>
    </div>
  );
};

export default DataProcessor;
