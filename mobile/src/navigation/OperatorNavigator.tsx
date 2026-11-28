import React from 'react';
import { View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';

import OperatorDashboard from '../screens/dashboard/OperatorDashboard';
import WorkflowGraphScreen from '../screens/workflows/WorkflowGraphScreen';
import NodeDetailScreen from '../screens/workflows/NodeDetailScreen';
import BatchListScreen from '../screens/batches/BatchListScreen';
import NewBatchScreen from '../screens/batches/NewBatchScreen';
import BatchDetailScreen from '../screens/batches/BatchDetailScreen';
import MaterialTransferScreen from '../screens/processing/MaterialTransferScreen';
import RejectionReturnsScreen from '../screens/rejections/RejectionReturnsScreen';
import ReportsScreen from '../screens/reports/ReportsScreen';
import MenuScreen from '../screens/menu/MenuScreen';
import IntakeListScreen from '../screens/intake/IntakeListScreen';
import NewIntakeScreen from '../screens/intake/NewIntakeScreen';
import SiloListScreen from '../screens/silos/SiloListScreen';
import SiloDetailScreen from '../screens/silos/SiloDetailScreen';
import ShiftScreen from '../screens/shifts/ShiftScreen';
import InventoryScreen from '../screens/inventory/InventoryScreen';
import ProductionListScreen from '../screens/processing/ProductionListScreen';
import ProductionTransferScreen from '../screens/processing/ProductionTransferScreen';
import ProductionDetailScreen from '../screens/processing/ProductionDetailScreen';
import ByproductsScreen from '../screens/byproducts/ByproductsScreen';
import TransfersScreen from '../screens/transfers/TransfersScreen';
import DispatchScreen from '../screens/dispatch/DispatchScreen';
import SettingsScreen from '../screens/settings/SettingsScreen';
import YieldScreen from '../screens/yield/YieldScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function HomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="OperatorDashboard" component={OperatorDashboard} />
      <Stack.Screen name="NewBatch" component={NewBatchScreen} options={{ headerShown: true, title: 'New Intake Batch' }} />
      <Stack.Screen name="BatchDetail" component={BatchDetailScreen} options={{ headerShown: true, title: 'Batch Genealogy' }} />
      <Stack.Screen name="MaterialTransfer" component={MaterialTransferScreen} options={{ headerShown: true, title: 'Material Transfer' }} />
      <Stack.Screen name="WorkflowGraph" component={WorkflowGraphScreen} options={{ headerShown: true, title: 'Workflow Map' }} />
      <Stack.Screen name="NodeDetail" component={NodeDetailScreen} options={{ headerShown: true, title: 'Machine / Node Details' }} />
      <Stack.Screen name="Yield" component={YieldScreen} options={{ headerShown: true, title: 'Lab Yield Entry' }} />
      <Stack.Screen name="NewIntake" component={NewIntakeScreen} options={{ headerShown: true, title: 'New Intake' }} />
      <Stack.Screen name="Shifts" component={ShiftScreen} options={{ headerShown: true, title: 'Shift Summary' }} />
      <Stack.Screen name="ProductionDetail" component={ProductionDetailScreen} options={{ headerShown: true, title: 'Production Run Details' }} />
    </Stack.Navigator>
  );
}

function WorkflowStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="WorkflowGraph" component={WorkflowGraphScreen} />
      <Stack.Screen name="NodeDetail" component={NodeDetailScreen} options={{ headerShown: true, title: 'Machine / Node Details' }} />
      <Stack.Screen name="BatchDetail" component={BatchDetailScreen} options={{ headerShown: true, title: 'Batch Genealogy' }} />
      <Stack.Screen name="MaterialTransfer" component={MaterialTransferScreen} options={{ headerShown: true, title: 'Material Transfer' }} />
    </Stack.Navigator>
  );
}

function BatchesStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="BatchList" component={BatchListScreen} />
      <Stack.Screen name="NewBatch" component={NewBatchScreen} options={{ headerShown: true, title: 'New Intake Batch' }} />
      <Stack.Screen name="BatchDetail" component={BatchDetailScreen} options={{ headerShown: true, title: 'Batch Genealogy' }} />
      <Stack.Screen name="MaterialTransfer" component={MaterialTransferScreen} options={{ headerShown: true, title: 'Material Transfer' }} />
      <Stack.Screen name="WorkflowGraph" component={WorkflowGraphScreen} options={{ headerShown: true, title: 'Workflow Map' }} />
    </Stack.Navigator>
  );
}

function HubStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MenuHome" component={MenuScreen} />
      <Stack.Screen name="RejectionReturns" component={RejectionReturnsScreen} options={{ headerShown: true, title: 'Rejections & Returns' }} />
      <Stack.Screen name="Reports" component={ReportsScreen} options={{ headerShown: true, title: 'Reports & Export' }} />
      <Stack.Screen name="Intake" component={IntakeListScreen} options={{ headerShown: true, title: 'Intake' }} />
      <Stack.Screen name="NewIntake" component={NewIntakeScreen} options={{ headerShown: true, title: 'New Intake' }} />
      <Stack.Screen name="Silos" component={SiloListScreen} options={{ headerShown: true, title: 'Silos & Locations' }} />
      <Stack.Screen name="SiloDetail" component={SiloDetailScreen} options={{ headerShown: true, title: 'Silo' }} />
      <Stack.Screen name="Inventory" component={InventoryScreen} options={{ headerShown: true, title: 'Live Inventory' }} />
      <Stack.Screen name="ProductionList" component={ProductionListScreen} options={{ headerShown: true, title: 'Production Runs' }} />
      <Stack.Screen name="NewTransfer" component={ProductionTransferScreen} options={{ headerShown: true, title: 'New Production Transfer' }} />
      <Stack.Screen name="ProductionDetail" component={ProductionDetailScreen} options={{ headerShown: true, title: 'Run Details' }} />
      <Stack.Screen name="ByProducts" component={ByproductsScreen} options={{ headerShown: true, title: 'By-products' }} />
      <Stack.Screen name="Transfers" component={TransfersScreen} options={{ headerShown: true, title: 'Inter-Unit Transfers' }} />
      <Stack.Screen name="Dispatch" component={DispatchScreen} options={{ headerShown: true, title: 'Dispatch' }} />
      <Stack.Screen name="Shifts" component={ShiftScreen} options={{ headerShown: true, title: 'Shifts' }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ headerShown: true, title: 'Settings' }} />
    </Stack.Navigator>
  );
}

const renderIcon = (focused: boolean, color: string, Provider: any, name: string) => (
  <View className="items-center justify-center pt-2">
    {focused && <View className="w-1 h-1 bg-amber-500 rounded-full absolute top-0" />}
    <Provider name={name} size={22} color={color} />
  </View>
);

export default function OperatorNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#D97706',
        tabBarInactiveTintColor: '#A8A29E',
        tabBarStyle: {
          backgroundColor: '#FAFAF9',
          borderTopColor: '#E7E5E4',
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontFamily: 'Inter_500Medium',
          fontSize: 10,
        },
      }}
    >
      <Tab.Screen name="Home" component={HomeStack} options={{ tabBarIcon: ({ focused, color }) => renderIcon(focused, color, Feather, 'home') }} />
      <Tab.Screen name="Workflow" component={WorkflowStack} options={{ tabBarIcon: ({ focused, color }) => renderIcon(focused, color, MaterialCommunityIcons, 'sitemap') }} />
      <Tab.Screen name="Batches" component={BatchesStack} options={{ tabBarIcon: ({ focused, color }) => renderIcon(focused, color, Feather, 'layers') }} />
      <Tab.Screen name="Transfer" component={MaterialTransferScreen} options={{ tabBarIcon: ({ focused, color }) => renderIcon(focused, color, MaterialCommunityIcons, 'swap-horizontal') }} />
      <Tab.Screen name="Hub" component={HubStack} options={{ tabBarIcon: ({ focused, color }) => renderIcon(focused, color, Feather, 'grid') }} />
    </Tab.Navigator>
  );
}
