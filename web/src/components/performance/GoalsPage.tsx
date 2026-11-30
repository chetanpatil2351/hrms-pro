import React, { useEffect, useState } from "react";
import { Card, Table, Spin, Button, Modal, Form, Input, InputNumber, Select, message } from "antd";
import { fetchGoals, createGoal, updateGoal } from "../services/performanceService";
import type { GoalResponse, GoalCreateRequest, GoalUpdateRequest } from "./types";

const { Option } = Select;

const GoalsPage: React.FC = () => {
  const [goals, setGoals] = useState<GoalResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalResponse | null>(null);

  const loadGoals = async () => {
    try {
      const data = await fetchGoals();
      setGoals(data);
    } catch (e) {
      message.error("Failed to load goals");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGoals();
  }, []);

  const openModal = (goal?: GoalResponse) => {
    setEditingGoal(goal || null);
    setModalVisible(true);
  };

  const handleCancel = () => {
    setModalVisible(false);
    setEditingGoal(null);
  };

  const onFinish = async (values: any) => {
    try {
      if (editingGoal) {
        await updateGoal(editingGoal.id as unknown as string, values as GoalUpdateRequest);
        message.success("Goal updated");
      } else {
        await createGoal(values as GoalCreateRequest);
        message.success("Goal created");
      }
      await loadGoals();
    } catch (e) {
      message.error("Operation failed");
    } finally {
      handleCancel();
    }
  };

  if (loading) return <Spin tip="Loading goals..." />;

  return (
    <Card title="Performance Goals" extra={<Button onClick={() => openModal()}>New Goal</Button>}>
      <Table dataSource={goals} rowKey="id" columns={[
        { title: "Title", dataIndex: "title", key: "title" },
        { title: "Target", dataIndex: "targetValue", key: "target" },
        { title: "Current", dataIndex: "currentValue", key: "current" },
        { title: "Status", dataIndex: "status", key: "status" },
        { title: "Actions", key: "actions", render: (_, record) => (
          <Button size="small" onClick={() => openModal(record)}>Edit</Button>
        ) },
      ]} />
      <Modal
        visible={modalVisible}
        title={editingGoal ? "Edit Goal" : "Create Goal"}
        onCancel={handleCancel}
        footer={null}
      >
        <Form layout="vertical" initialValues={editingGoal as any} onFinish={onFinish}>
          <Form.Item name="title" label="Title" rules={[{ required: true }]}> 
            <Input />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="targetValue" label="Target Value">
            <InputNumber style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="currentValue" label="Current Value">
            <InputNumber style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="status" label="Status">
            <Select>
              <Option value="DRAFT">Draft</Option>
              <Option value="ACTIVE">Active</Option>
              <Option value="COMPLETED">Completed</Option>
              <Option value="ARCHIVED">Archived</Option>
            </Select>
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit">Submit</Button>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

export default GoalsPage;
