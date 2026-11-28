import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SupervisorDashboard from '../screens/dashboard/SupervisorDashboard';
import StockLedgerScreen from '../screens/inventory/StockLedgerScreen';
import StockAdjustmentScreen from '../screens/inventory/StockAdjustmentScreen';
import YieldScreen from '../screens/yield/YieldScreen';
import AuditLogsScreen from '../screens/audit/AuditLogsScreen';
import UserListScreen from '../screens/users/UserListScreen';
import CreateUserScreen from '../screens/users/CreateUserScreen';
import WorkflowGraphScreen from '../screens/workflows/WorkflowGraphScreen';
import NodeDetailScreen from '../screens/workflows/NodeDetailScreen';
import WorkflowAdminScreen from '../screens/workflows/WorkflowAdminScreen';
import BatchListScreen from '../screens/batches/BatchListScreen';
import NewBatchScreen from '../screens/batches/NewBatchScreen';
import BatchDetailScreen from '../screens/batches/BatchDetailScreen';
import MaterialTransferScreen from '../screens/processing/MaterialTransferScreen';
import RejectionReturnsScreen from '../screens/rejections/RejectionReturnsScreen';
import ReportsScreen from '../screens/reports/ReportsScreen';

const Stack = createNativeStackNavigator();

export default function SupervisorNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="SupervisorDashboard" component={SupervisorDashboard} />
      <Stack.Screen name="WorkflowGraph" component={WorkflowGraphScreen} options={{ headerShown: true, title: 'Production Workflow' }} />
      <Stack.Screen name="NodeDetail" component={NodeDetailScreen} options={{ headerShown: true, title: 'Machine / Node Details' }} />
      <Stack.Screen name="WorkflowAdmin" component={WorkflowAdminScreen} options={{ headerShown: true, title: 'Workflow Admin' }} />
      <Stack.Screen name="BatchList" component={BatchListScreen} options={{ headerShown: true, title: 'Production Batches' }} />
      <Stack.Screen name="NewBatch" component={NewBatchScreen} options={{ headerShown: true, title: 'New Intake Batch' }} />
      <Stack.Screen name="BatchDetail" component={BatchDetailScreen} options={{ headerShown: true, title: 'Batch Genealogy' }} />
      <Stack.Screen name="MaterialTransfer" component={MaterialTransferScreen} options={{ headerShown: true, title: 'Material Transfer' }} />
      <Stack.Screen name="RejectionReturns" component={RejectionReturnsScreen} options={{ headerShown: true, title: 'Rejections & Returns' }} />
      <Stack.Screen name="Reports" component={ReportsScreen} options={{ headerShown: true, title: 'Reports & Export' }} />
      <Stack.Screen name="StockLedger" component={StockLedgerScreen} options={{ headerShown: true, title: 'Stock Ledger' }} />
      <Stack.Screen name="StockAdjustment" component={StockAdjustmentScreen} options={{ headerShown: true, title: 'Stock Adjustment' }} />
      <Stack.Screen name="Yield" component={YieldScreen} options={{ headerShown: true, title: 'Lab Yield Entry' }} />
      <Stack.Screen name="AuditLogs" component={AuditLogsScreen} options={{ headerShown: true, title: 'Audit Logs' }} />
      <Stack.Screen name="UserList" component={UserListScreen} options={{ headerShown: true, title: 'Team Profiles' }} />
      <Stack.Screen name="CreateUser" component={CreateUserScreen} options={{ headerShown: true, title: 'Create Profile' }} />
    </Stack.Navigator>
  );
}
