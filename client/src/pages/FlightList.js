import React, { useState, useEffect } from 'react';
import { 
  Card, 
  Table, 
  Input, 
  Select, 
  DatePicker, 
  Button, 
  Space, 
  Tag, 
  Typography,
  Row,
  Col,
  Statistic,
  Spin,
  Alert,
  Tooltip
} from 'antd';
import { 
  SearchOutlined, 
  FilterOutlined,
  ExclamationCircleOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  EyeOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import moment from 'moment';

const { Title } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;

const FlightList = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [flights, setFlights] = useState([]);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({
    date: '2024-01-15', // Default to 2024 date where data exists
    category: '',
    carrier: '',
    origin: '',
    destination: '',
    search: ''
  });
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0
  });

  useEffect(() => {
    fetchFlights();
  }, [filters, pagination.current, pagination.pageSize]);

  const fetchFlights = async () => {
    try {
      setLoading(true);
      const params = {
        ...filters,
        limit: pagination.pageSize,
        offset: (pagination.current - 1) * pagination.pageSize,
        sortBy: 'difficulty_score',
        sortOrder: 'desc'
      };

      const response = await axios.get('/api/flights', { params });
      setFlights(response.data.flights);
      setTotal(response.data.total);
      setPagination(prev => ({ ...prev, total: response.data.total }));
    } catch (error) {
      console.error('Error fetching flights:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, current: 1 }));
  };

  const clearDateFilter = () => {
    setFilters(prev => ({ ...prev, date: '' }));
    setPagination(prev => ({ ...prev, current: 1 }));
  };

  const handleTableChange = (pagination) => {
    setPagination(pagination);
  };

  const getDifficultyColor = (category) => {
    switch (category) {
      case 'Difficult': return 'red';
      case 'Medium': return 'orange';
      case 'Easy': return 'green';
      default: return 'default';
    }
  };

  const getDifficultyIcon = (category) => {
    switch (category) {
      case 'Difficult': return <ExclamationCircleOutlined />;
      case 'Medium': return <WarningOutlined />;
      case 'Easy': return <CheckCircleOutlined />;
      default: return null;
    }
  };

  const formatTime = (datetime) => {
    return moment(datetime).format('HH:mm');
  };

  const formatDelay = (delayMinutes) => {
    if (!delayMinutes || delayMinutes <= 0) return null;
    return (
      <span style={{ color: delayMinutes > 30 ? '#ff4d4f' : '#faad14' }}>
        +{delayMinutes}m
      </span>
    );
  };

  const columns = [
    {
      title: 'Flight',
      dataIndex: 'flight_number',
      key: 'flight_number',
      width: 120,
      render: (text, record) => (
        <div>
          <div style={{ fontWeight: 'bold', fontSize: '16px' }}>{text}</div>
          <div style={{ fontSize: '12px', color: '#666' }}>
            {record.carrier}
          </div>
        </div>
      ),
    },
    {
      title: 'Route',
      key: 'route',
      width: 150,
      render: (record) => (
        <div>
          <div style={{ fontWeight: 'bold' }}>
            {record.scheduled_departure_station_code} → {record.scheduled_arrival_station_code}
          </div>
          <div style={{ fontSize: '12px', color: '#666' }}>
            {formatTime(record.scheduled_departure_datetime_local)}
          </div>
        </div>
      ),
    },
    {
      title: 'Aircraft',
      key: 'aircraft',
      width: 120,
      render: (record) => (
        <div>
          <div style={{ fontWeight: 'bold' }}>{record.fleet_type}</div>
          <div style={{ fontSize: '12px', color: '#666' }}>
            {record.total_seats} seats
          </div>
        </div>
      ),
    },
    {
      title: 'Delay',
      dataIndex: 'departure_delay_minutes',
      key: 'delay',
      width: 80,
      render: (delay) => formatDelay(delay),
    },
    {
      title: 'Load Factor',
      dataIndex: 'load_factor',
      key: 'load_factor',
      width: 100,
      render: (loadFactor) => (
        <span style={{ 
          color: loadFactor > 0.9 ? '#ff4d4f' : loadFactor > 0.8 ? '#faad14' : '#52c41a' 
        }}>
          {((loadFactor || 0) * 100).toFixed(1)}%
        </span>
      ),
    },
    {
      title: 'Ground Time',
      key: 'ground_time',
      width: 120,
      render: (record) => {
        const ratio = record.ground_time_ratio || 0;
        return (
          <div>
            <div style={{ fontWeight: 'bold' }}>
              {record.scheduled_ground_time_minutes}m
            </div>
            <div style={{ 
              fontSize: '12px', 
              color: ratio < 1.2 ? '#ff4d4f' : ratio < 1.5 ? '#faad14' : '#52c41a' 
            }}>
              {ratio.toFixed(2)}x min
            </div>
          </div>
        );
      },
    },
    {
      title: 'Difficulty Score',
      dataIndex: 'difficulty_score',
      key: 'difficulty_score',
      width: 120,
      render: (score) => (
        <div style={{ textAlign: 'center' }}>
          <div style={{ 
            fontSize: '18px', 
            fontWeight: 'bold',
            color: score > 70 ? '#ff4d4f' : score > 40 ? '#faad14' : '#52c41a'
          }}>
            {score?.toFixed(1) || 'N/A'}
          </div>
        </div>
      ),
    },
    {
      title: 'Category',
      dataIndex: 'difficulty_category',
      key: 'difficulty_category',
      width: 100,
      render: (category) => (
        <Tag 
          color={getDifficultyColor(category)} 
          icon={getDifficultyIcon(category)}
        >
          {category}
        </Tag>
      ),
    },
    {
      title: 'Rank',
      dataIndex: 'difficulty_rank',
      key: 'difficulty_rank',
      width: 80,
      render: (rank) => (
        <span style={{ fontWeight: 'bold', fontSize: '16px' }}>
          #{rank}
        </span>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 80,
      render: (record) => (
        <Tooltip title="View Details">
          <Button 
            type="primary" 
            icon={<EyeOutlined />} 
            size="small"
            onClick={() => navigate(`/flights/${record._id}`)}
          />
        </Tooltip>
      ),
    },
  ];

  const categoryStats = flights.reduce((acc, flight) => {
    const category = flight.difficulty_category || 'Unknown';
    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <Title level={2}>Flight Difficulty List</Title>
      </div>

      {/* Filters */}
      <Card style={{ marginBottom: '24px' }}>
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} md={6}>
            <DatePicker
              value={moment(filters.date)}
              onChange={(date) => handleFilterChange('date', date.format('YYYY-MM-DD'))}
              style={{ width: '100%' }}
              placeholder="Select Date"
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Select
              value={filters.category}
              onChange={(value) => handleFilterChange('category', value)}
              style={{ width: '100%' }}
              placeholder="Difficulty Category"
              allowClear
            >
              <Option value="Difficult">Difficult</Option>
              <Option value="Medium">Medium</Option>
              <Option value="Easy">Easy</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Select
              value={filters.carrier}
              onChange={(value) => handleFilterChange('carrier', value)}
              style={{ width: '100%' }}
              placeholder="Carrier"
              allowClear
            >
              <Option value="Mainline">Mainline</Option>
              <Option value="Express">Express</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Input
              placeholder="Search flights..."
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              prefix={<SearchOutlined />}
            />
          </Col>
        </Row>
      </Card>

      {/* Statistics */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Total Flights"
              value={total}
              prefix={<ExclamationCircleOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Difficult Flights"
              value={categoryStats.Difficult || 0}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Avg Score"
              value={flights.reduce((sum, f) => sum + (f.difficulty_score || 0), 0) / flights.length || 0}
              precision={1}
              valueStyle={{ color: '#1f4e79' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Flights Table */}
      <Card>
        <Table
          columns={columns}
          dataSource={flights}
          loading={loading}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) => 
              `${range[0]}-${range[1]} of ${total} flights`,
          }}
          onChange={handleTableChange}
          rowKey="_id"
          scroll={{ x: 1200 }}
        />
      </Card>
    </div>
  );
};

export default FlightList;
