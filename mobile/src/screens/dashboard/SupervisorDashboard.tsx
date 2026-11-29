import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity } from 'react-native';
import { api, apiErrorMessage } from '../../services/api';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import PrimaryButton from '../../components/feedback/PrimaryButton';
import StatusBadge from '../../components/status/StatusBadge';
import MillSelector from '../../components/inputs/MillSelector';
import { useAuthStore } from '../../store/useAuthStore';
import { useMillStore } from '../../store/useMillStore';

export default function SupervisorDashboard({ navigation }: any) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const selectedMillId = useMillStore((s) => s.selectedMillId);
  const millsLoading = useMillStore((s) => s.loading);
  const millsError = useMillStore((s) => s.error);
  const loadMills = useMillStore((s) => s.loadMills);

  const fetchDashboard = useCallback(async () => {
    if (!selectedMillId) {
      if (!millsLoading) {
        setLoading(false);
        setRefreshing(false);
      }
      return;
    }
    try {
      const res = await api.get(`/dashboard/supervisor?millId=${selectedMillId}`);
      setData(res.data.data);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedMillId, millsLoading]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const onRefresh = () => {
    setRefreshing(true);
    if (!selectedMillId) {
      const preferredUnit = typeof user?.unit === 'string' ? user.unit : user?.unit?._id;
      loadMills(preferredUnit).catch(() => {});
      return;
    }
    fetchDashboard();
  };

  if ((loading || millsLoading) && !data && !millsError) {
    return (
      <View className="flex-1 items-center justify-center bg-stone-50">
        <ActivityIndicator size="large" color="#F59E0B" />
      </View>
    );
  }

  const ov = data?.millOverview;

  return (
    <ScrollView
      className="flex-1 bg-stone-50"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View className="p-6 pt-10 bg-white border-b border-stone-200">
        <View className="flex-row justify-between items-center mb-3">
          <View>
            <Text className="text-3xl font-displayExtraBold text-stone-900">Porwal Agro</Text>
            <Text className="text-stone-500 font-sansMedium text-sm mt-0.5">
              {user?.name || 'Command Center'} ({user?.role})
            </Text>
          </View>
          <TouchableOpacity
            onPress={logout}
            className="bg-stone-100 p-2.5 rounded-full border border-stone-200"
          >
            <Feather name="log-out" size={18} color="#57534E" />
          </TouchableOpacity>
        </View>
        <MillSelector />
      </View>

      <View className="p-6 space-y-5">
        {(error || millsError || (!selectedMillId && !millsLoading)) && (
          <View className="bg-red-50 border border-red-200 p-3 rounded-2xl">
            <Text className="text-red-700 text-xs font-sans">
              {error || millsError || 'No active mill workflow found on the server.'}
            </Text>
          </View>
        )}

        {/* Mill Overview Metrics */}
        {ov && (
          <View className="bg-white border border-stone-200 rounded-3xl p-4 shadow-sm">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="font-sansBold text-stone-800 text-sm">
                {ov.mill?.name || 'Selected Mill'} Overview
              </Text>
              <Text className="text-[11px] font-sansBold text-emerald-700">
                Workflow v{ov.activeWorkflowVersion?.versionNumber || 1} ({ov.activeWorkflowVersion?.status || 'PUBLISHED'})
              </Text>
            </View>
            <View className="flex-row flex-wrap justify-between">
              <View className="w-[48%] bg-amber-50 p-3 rounded-2xl mb-2.5">
                <Text className="text-[10px] font-sansBold text-amber-700 uppercase">Raw Intake</Text>
                <Text className="text-lg font-displayBold text-stone-900">{ov.totalRawIntakeKg?.toLocaleString()} kg</Text>
              </View>
              <View className="w-[48%] bg-stone-50 p-3 rounded-2xl mb-2.5">
                <Text className="text-[10px] font-sansBold text-stone-500 uppercase">Active Batches / WIP</Text>
                <Text className="text-lg font-displayBold text-stone-900">
                  {ov.activeBatchesCount} • {ov.wipQtyKg?.toLocaleString()} kg
                </Text>
              </View>
              <View className="w-[48%] bg-emerald-50 p-3 rounded-2xl mb-2.5">
                <Text className="text-[10px] font-sansBold text-emerald-700 uppercase">Finished / Yield</Text>
                <Text className="text-lg font-displayBold text-emerald-800">
                  {ov.finishedOutputKg?.toLocaleString()} kg ({ov.yieldPct}%)
                </Text>
              </View>
              <View className="w-[48%] bg-red-50 p-3 rounded-2xl mb-2.5">
                <Text className="text-[10px] font-sansBold text-red-700 uppercase">Rejections / Returns</Text>
                <Text className="text-lg font-displayBold text-red-700">
                  {ov.rejectedQtyKg} / {ov.returnedQtyKg} kg
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Quick Navigation Shortcuts Grid */}
        <View className="flex-row flex-wrap justify-between">
          <TouchableOpacity
            onPress={() => navigation.navigate('WorkflowGraph')}
            className="w-[48%] bg-amber-500 p-4 rounded-2xl shadow-sm mb-3"
          >
            <MaterialCommunityIcons name="sitemap" size={20} color="#fff" />
            <Text className="text-white font-sansBold text-base mt-2">Workflow Map</Text>
            <Text className="text-amber-100 text-xs font-sans mt-0.5">Interactive Routes</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('BatchList')}
            className="w-[48%] bg-stone-900 p-4 rounded-2xl shadow-sm mb-3"
          >
            <Feather name="layers" size={20} color="#fff" />
            <Text className="text-white font-sansBold text-base mt-2">Batches</Text>
            <Text className="text-stone-400 text-xs font-sans mt-0.5">Genealogy & Balance</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('MaterialTransfer')}
            className="w-[48%] bg-white border border-stone-200 p-4 rounded-2xl shadow-sm mb-3"
          >
            <MaterialCommunityIcons name="swap-horizontal" size={20} color="#D97706" />
            <Text className="text-stone-800 font-sansBold text-base mt-2">Transfer</Text>
            <Text className="text-stone-400 text-xs font-sans mt-0.5">Move / Separate</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('RejectionReturns')}
            className="w-[48%] bg-white border border-stone-200 p-4 rounded-2xl shadow-sm mb-3"
          >
            <Feather name="alert-triangle" size={20} color="#DC2626" />
            <Text className="text-stone-800 font-sansBold text-base mt-2">Rejections</Text>
            <Text className="text-stone-400 text-xs font-sans mt-0.5">Returns & Disposal</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('WorkflowAdmin')}
            className="w-[48%] bg-white border border-stone-200 p-4 rounded-2xl shadow-sm mb-3"
          >
            <Feather name="sliders" size={20} color="#7C3AED" />
            <Text className="text-stone-800 font-sansBold text-base mt-2">Workflow Admin</Text>
            <Text className="text-stone-400 text-xs font-sans mt-0.5">
              {ov?.openClarificationsCount || 0} Clarifications
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('Reports')}
            className="w-[48%] bg-white border border-stone-200 p-4 rounded-2xl shadow-sm mb-3"
          >
            <Feather name="bar-chart-2" size={20} color="#059669" />
            <Text className="text-stone-800 font-sansBold text-base mt-2">Reports</Text>
            <Text className="text-stone-400 text-xs font-sans mt-0.5">Export CSV</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('StockLedger')}
            className="w-[48%] bg-white border border-stone-200 p-4 rounded-2xl shadow-sm mb-3"
          >
            <Feather name="book-open" size={20} color="#F59E0B" />
            <Text className="text-stone-800 font-sansBold text-base mt-2">Stock Ledger</Text>
            <Text className="text-stone-400 text-xs font-sans mt-0.5">Transactions</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('UserList')}
            className="w-[48%] bg-white border border-stone-200 p-4 rounded-2xl shadow-sm mb-3"
          >
            <Feather name="users" size={20} color="#2563EB" />
            <Text className="text-stone-800 font-sansBold text-base mt-2">Team & Audit</Text>
            <Text className="text-stone-400 text-xs font-sans mt-0.5">Profiles</Text>
          </TouchableOpacity>
        </View>

        {/* Silo / Location Status with Idle Time */}
        {data?.siloStatus?.length > 0 && (
          <View>
            <Text className="text-[13px] font-sansBold text-stone-500 uppercase tracking-wide mb-3">
              Storage Locations & Idle Time
            </Text>
            {data.siloStatus.map((loc: any) => (
              <View key={loc._id} className="bg-white p-4 rounded-2xl mb-3 shadow-sm border border-stone-200">
                <View className="flex-row justify-between items-center mb-2">
                  <View className="flex-row items-center flex-1">
                    <View className="bg-amber-500/10 p-2 rounded-xl mr-3">
                      <MaterialCommunityIcons name="silo" size={18} color="#F59E0B" />
                    </View>
                    <View className="flex-1">
                      <Text className="font-sansBold text-stone-800" numberOfLines={1}>{loc.name}</Text>
                      <Text className="text-stone-400 text-[10px] font-sans">
                        {(loc.currentQuantityKg || 0).toLocaleString()} kg
                      </Text>
                    </View>
                  </View>
                  <View className="items-end">
                    {loc.status && <StatusBadge status={loc.status} />}
                    <Text className="text-[10px] font-sansBold text-stone-500 mt-1">
                      {loc.idleTimeFormatted || 'No activity'}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Recent Audit Logs & Adjustment */}
        <View className="flex-row space-x-2 mb-8">
          <View className="flex-1 mr-2">
            <PrimaryButton
              label="Stock Adjustment"
              iconName="edit-3"
              onPress={() => navigation.navigate('StockAdjustment')}
            />
          </View>
          <View className="flex-1">
            <PrimaryButton
              label="Audit Logs"
              iconName="shield"
              onPress={() => navigation.navigate('AuditLogs')}
            />
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
