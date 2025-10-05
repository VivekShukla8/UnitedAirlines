import React, { useState, useEffect } from 'react';
import { 
  Card, 
  Row, 
  Col, 
  Statistic, 
  Typography, 
  DatePicker, 
  Select, 
  Spin,
  Alert,
  Table,
  Tag
} from 'antd';
import { 
  ClockCircleOutlined, 
  RocketOutlined, 
  ExclamationCircleOutlined,
  CheckCircleOutlined,
  WarningOutlined
} from '@ant-design/icons';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import axios from 'axios';
import moment from 'moment';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const Dashboard = () => {
  const [loading, setLoading] = useState(true);
  
  // Initialize dates from localStorage or use 2024 defaults
  const getInitialDateRange = () => {
    const saved = localStorage.getItem('dashboardDateRange');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return [moment(parsed[0]), moment(parsed[1])];
      } catch (e) {
        console.error('Error parsing saved date range:', e);
      }
    }
    // Default to 2024 dates where data exists
    return [moment('2024-01-15'), moment('2024-01-20')];
  };
  
  const getInitialSelectedDate = () => {
    const saved = localStorage.getItem('dashboardSelectedDate');
    if (saved) {
      return saved;
    }
    // Default to 2024 date where data exists
    return '2024-01-15';
  };
  
  const [dateRange, setDateRange] = useState(getInitialDateRange);
  const [selectedDate, setSelectedDate] = useState(getInitialSelectedDate);
  const [dashboardData, setDashboardData] = useState({});
  const [dailySummary, setDailySummary] = useState({});
  const [trends, setTrends] = useState([]);
  const [topDifficultFlights, setTopDifficultFlights] = useState([]);

  useEffect(() => {
    fetchDashboardData();
  }, [selectedDate]);

  useEffect(() => {
    fetchTrendsData();
  }, [dateRange]);

  // Save dates to localStorage when they change
  const handleDateRangeChange = (dates) => {
    if (dates && dates[0] && dates[1]) {
      setDateRange(dates);
      localStorage.setItem('dashboardDateRange', JSON.stringify([
        dates[0].format('YYYY-MM-DD'),
        dates[1].format('YYYY-MM-DD')
      ]));
    } else {
      // If dates are cleared, set to default 2024 range
      const defaultRange = [moment('2024-01-15'), moment('2024-01-20')];
      setDateRange(defaultRange);
      localStorage.setItem('dashboardDateRange', JSON.stringify([
        '2024-01-15',
        '2024-01-20'
      ]));
    }
  };

  const handleSelectedDateChange = (date) => {
    if (date) {
      const dateString = date.format('YYYY-MM-DD');
      setSelectedDate(dateString);
      localStorage.setItem('dashboardSelectedDate', dateString);
    } else {
      // If date is cleared, set to default 2024 date
      const defaultDate = '2024-01-15';
      setSelectedDate(defaultDate);
      localStorage.setItem('dashboardSelectedDate', defaultDate);
    }
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [edaResponse, summaryResponse] = await Promise.all([
        axios.get(`/api/analytics/eda?startDate=${dateRange[0].format('YYYY-MM-DD')}&endDate=${dateRange[1].format('YYYY-MM-DD')}`),
        axios.get(`/api/flights/daily/${selectedDate}/summary`)
      ]);

      setDashboardData(edaResponse.data);
      setDailySummary(summaryResponse.data);
      setTopDifficultFlights(summaryResponse.data.topDifficultFlights || []);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTrendsData = async () => {
    try {
      const response = await axios.get(`/api/analytics/trends?startDate=${dateRange[0].format('YYYY-MM-DD')}&endDate=${dateRange[1].format('YYYY-MM-DD')}`);
      setTrends(response.data);
    } catch (error) {
      console.error('Error fetching trends data:', error);
    }
  };

  const getDifficultyColor = (category) => {
    switch (category) {
      case 'Difficult': return '#ff4d4f';
      case 'Medium': return '#faad14';
      case 'Easy': return '#52c41a';
      default: return '#d9d9d9';
    }
  };

  const getDifficultyIcon = (category) => {
    switch (category) {
      case 'Difficult': return <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />;
      case 'Medium': return <WarningOutlined style={{ color: '#faad14' }} />;
      case 'Easy': return <CheckCircleOutlined style={{ color: '#52c41a' }} />;
      default: return null;
    }
  };

  const pieData = dailySummary.categoryBreakdown?.map(item => ({
    name: item._id,
    value: item.count,
    color: getDifficultyColor(item._id)
  })) || [];

  const flightColumns = [
    {
      title: 'Flight',
      dataIndex: 'flight_number',
      key: 'flight_number',
      render: (text, record) => (
        <div>
          <div style={{ fontWeight: 'bold' }}>{text}</div>
          <div style={{ fontSize: '12px', color: '#666' }}>
            {record.scheduled_departure_station_code} → {record.scheduled_arrival_station_code}
          </div>
        </div>
      ),
    },
    {
      title: 'Score',
      dataIndex: 'difficulty_score',
      key: 'difficulty_score',
      render: (score) => (
        <span style={{ fontWeight: 'bold', fontSize: '16px' }}>
          {score?.toFixed(1) || 'N/A'}
        </span>
      ),
    },
    {
      title: 'Category',
      dataIndex: 'difficulty_category',
      key: 'difficulty_category',
      render: (category) => (
        <Tag 
          color={getDifficultyColor(category)} 
          icon={getDifficultyIcon(category)}
        >
          {category}
        </Tag>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="loading-container">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <Title level={2}>Flight Difficulty Dashboard</Title>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <RangePicker
            value={dateRange}
            onChange={handleDateRangeChange}
            style={{ width: '300px' }}
          />
          <DatePicker
            value={moment(selectedDate)}
            onChange={handleSelectedDateChange}
            placeholder="Select specific date"
          />
        </div>
      </div>

      {/* Key Metrics */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={12} md={6}>
          <Card className="dashboard-card">
            <Statistic
              title="Average Delay"
              value={dashboardData.delayAnalysis?.averageDelay || 0}
              suffix="min"
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="dashboard-card">
            <Statistic
              title="Delayed Flights"
              value={dashboardData.delayAnalysis?.delayedFlights || 0}
              suffix={`/ ${dashboardData.delayAnalysis?.totalFlights || 0}`}
              prefix={<ExclamationCircleOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="dashboard-card">
            <Statistic
              title="Avg Load Factor"
              value={dashboardData.passengerAnalysis?.avgLoadFactor || 0}
              suffix="%"
              prefix={<RocketOutlined />}
              valueStyle={{ color: '#52c41a' }}
              formatter={(value) => ((value || 0) * 100).toFixed(1)}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="dashboard-card">
            <Statistic
              title="Avg Difficulty Score"
              value={dailySummary.summary?.averageDifficultyScore || 0}
              prefix={<WarningOutlined />}
              valueStyle={{ color: '#1f4e79' }}
              precision={1}
            />
          </Card>
        </Col>
      </Row>

      {/* Charts Row */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} lg={12}>
          <Card title="Difficulty Score Trends" className="chart-container">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(value) => moment(value).format('MM/DD')}
                />
                <YAxis />
                <Tooltip 
                  labelFormatter={(value) => moment(value).format('MMM DD, YYYY')}
                />
                <Line 
                  type="monotone" 
                  dataKey="avgDifficultyScore" 
                  stroke="#1f4e79" 
                  strokeWidth={2}
                  name="Avg Difficulty Score"
                />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Flight Difficulty Distribution" className="chart-container">
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </Col>
      </Row>

      {/* Top Difficult Flights */}
      <Card title="Top Difficult Flights Today" className="dashboard-card">
        <Table
          dataSource={topDifficultFlights}
          columns={flightColumns}
          pagination={false}
          size="small"
          rowKey="flight_number"
        />
      </Card>

      {/* Ground Time Analysis */}
      <Row gutter={[16, 16]} style={{ marginTop: '24px' }}>
        <Col xs={24} md={12}>
          <Card title="Ground Time Analysis" className="dashboard-card">
            <div style={{ textAlign: 'center' }}>
              <Statistic
                title="Avg Ground Time Ratio"
                value={dashboardData.groundTimeAnalysis?.avgGroundTimeRatio || 0}
                precision={2}
                valueStyle={{ fontSize: '24px', color: '#1f4e79' }}
              />
              <div style={{ marginTop: '16px' }}>
                <Text type="secondary">
                  Flights below minimum turn time: {dashboardData.groundTimeAnalysis?.flightsBelowMinTurn || 0}
                </Text>
              </div>
            </div>
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title="Bag Analysis" className="dashboard-card">
            <div style={{ textAlign: 'center' }}>
              <Statistic
                title="Avg Transfer Bag Ratio"
                value={dashboardData.bagAnalysis?.avgTransferRatio || 0}
                suffix="%"
                precision={1}
                valueStyle={{ fontSize: '24px', color: '#52c41a' }}
                formatter={(value) => ((value || 0) * 100).toFixed(1)}
              />
              <div style={{ marginTop: '16px' }}>
                <Text type="secondary">
                  Avg bags per flight: {dashboardData.bagAnalysis?.avgBagsPerFlight?.toFixed(1) || 0}
                </Text>
              </div>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;
