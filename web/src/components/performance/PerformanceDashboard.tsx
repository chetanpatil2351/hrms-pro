import React, { useEffect, useState } from "react";
import { Card, Table, Spin, message } from "antd";
import { fetchGoals, fetchKpis, fetchReviewCycles } from "../services/performanceService";
import type { GoalResponse } from "../services/performanceService";
import type { KpiResponse } from "../services/performanceService";
import type { ReviewCycleResponse } from "../services/performanceService";

const PerformanceDashboard: React.FC = () => {
  const [goals, setGoals] = useState<GoalResponse[]>([]);
  const [kpis, setKpis] = useState<KpiResponse[]>([]);
  const [cycles, setCycles] = useState<ReviewCycleResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [g, k, c] = await Promise.all([
          fetchGoals(),
          fetchKpis(),
          fetchReviewCycles(),
        ]);
        setGoals(g);
        setKpis(k);
        setCycles(c);
      } catch (err) {
        console.error(err);
        message.error("Failed to load performance data");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return <Spin tip="Loading performance data..." />;
  }

  return (
    <>
      <Card title="Goals" style={{ marginBottom: 16 }}>
        <Table
          dataSource={goals}
          rowKey="id"
          columns={[
            { title: "Title", dataIndex: "title", key: "title" },
            { title: "Target", dataIndex: "targetValue", key: "target" },
            { title: "Current", dataIndex: "currentValue", key: "current" },
            { title: "Status", dataIndex: "status", key: "status" },
          ]}
        />
      </Card>
      <Card title="KPIs" style={{ marginBottom: 16 }}>
        <Table
          dataSource={kpis}
          rowKey="id"
          columns={[
            { title: "Name", dataIndex: "name", key: "name" },
            { title: "Target", dataIndex: "targetValue", key: "target" },
            { title: "Actual", dataIndex: "actualValue", key: "actual" },
            { title: "Status", dataIndex: "status", key: "status" },
          ]}
        />
      </Card>
      <Card title="Review Cycles">
        <Table
          dataSource={cycles}
          rowKey="id"
          columns={[
            { title: "Name", dataIndex: "name", key: "name" },
            { title: "Start", dataIndex: "startDate", key: "start" },
            { title: "End", dataIndex: "endDate", key: "end" },
            { title: "Status", dataIndex: "status", key: "status" },
          ]}
        />
      </Card>
    </>
  );
};

export default PerformanceDashboard;
