import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity } from 'react-native';
import { api, apiErrorMessage } from '../../services/api';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import MillSelector from '../../components/inputs/MillSelector';
import { useAuthStore } from '../../store/useAuthStore';
import { useMillStore } from '../../store/useMillStore';

export default function OperatorDashboard({ navigation }: any) {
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
      const res = await api.get(`/dashboard/operator?millId=${selectedMillId}`);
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
              {user?.name || 'Production Floor'}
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

        {/* Quick Action Shortcuts */}
        <View className="flex-row flex-wrap justify-between">
          <TouchableOpacity
            onPress={() => navigation.navigate('Transfer')}
            className="w-[48%] bg-amber-500 p-4 rounded-2xl shadow-sm mb-3"
          >
            <MaterialCommunityIcons name="swap-horizontal" size={20} color="#fff" />
            <Text className="text-white font-sansBold text-base mt-2">Move Material</Text>
            <Text className="text-amber-100 text-xs font-sans">Workflow Transfer</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('NewBatch')}
            className="w-[48%] bg-stone-900 p-4 rounded-2xl shadow-sm mb-3"
          >
            <Feather name="plus-circle" size={20} color="#fff" />
            <Text className="text-white font-sansBold text-base mt-2">New Batch</Text>
            <Text className="text-stone-400 text-xs font-sans">Raw Intake Lot</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('Workflow')}
            className="w-[48%] bg-white border border-stone-200 p-4 rounded-2xl shadow-sm mb-3"
          >
            <MaterialCommunityIcons name="sitemap" size={20} color="#D97706" />
            <Text className="text-stone-800 font-sansBold text-base mt-2">Workflow Map</Text>
            <Text className="text-stone-400 text-xs font-sans">Inspect Machines</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('Yield')}
            className="w-[48%] bg-white border border-stone-200 p-4 rounded-2xl shadow-sm mb-3"
          >
            <Feather name="percent" size={20} color="#059669" />
            <Text className="text-stone-800 font-sansBold text-base mt-2">Lab Yield</Text>
            <Text className="text-stone-400 text-xs font-sans">Submit Lab %</Text>
          </TouchableOpacity>
        </View>

        {/* Mill Overview Summary */}
        {ov && (
          <View className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
            <Text className="text-xs font-sansBold text-stone-400 uppercase mb-2">
              {ov.mill?.name} • Live Snapshot
            </Text>
            <View className="flex-row justify-between">
              <View>
                <Text className="text-[10px] text-stone-400 font-sans">Active Batches</Text>
                <Text className="text-base font-displayBold text-stone-900">{ov.activeBatchesCount}</Text>
              </View>
              <View>
                <Text className="text-[10px] text-stone-400 font-sans">WIP</Text>
                <Text className="text-base font-displayBold text-amber-600">{ov.wipQtyKg?.toLocaleString()} kg</Text>
              </View>
              <View>
                <Text className="text-[10px] text-stone-400 font-sans">Finished</Text>
                <Text className="text-base font-displayBold text-emerald-700">{ov.finishedOutputKg?.toLocaleString()} kg</Text>
              </View>
              <View>
                <Text className="text-[10px] text-stone-400 font-sans">Rejected</Text>
                <Text className="text-base font-displayBold text-red-600">{ov.rejectedQtyKg?.toLocaleString()} kg</Text>
              </View>
            </View>
          </View>
        )}

        {/* Active Batches */}
        <View>
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-[13px] font-sansBold text-stone-500 uppercase tracking-wide">
              Active Mill Batches
            </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Batches')}>
              <Text className="text-amber-600 font-sansBold text-xs">View All →</Text>
            </TouchableOpacity>
          </View>
          {data?.activeBatches?.length > 0 ? (
            data.activeBatches.map((b: any) => (
              <TouchableOpacity
                key={b._id}
                onPress={() => navigation.navigate('BatchDetail', { batchId: b._id })}
                className="bg-white p-4 rounded-2xl mb-2.5 border border-stone-200 flex-row justify-between items-center"
              >
                <View>
                  <Text className="font-sansBold text-stone-900 text-sm">{b.batchNumber}</Text>
                  <Text className="text-stone-400 text-xs font-sans">
                    {b.rawMaterial?.name} • WIP: {b.currentWipQtyKg} kg
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color="#A8A29E" />
              </TouchableOpacity>
            ))
          ) : (
            <View className="bg-white border border-stone-200 p-4 rounded-2xl items-center">
              <Text className="text-stone-400 font-sans text-xs">No active batches in this mill.</Text>
            </View>
          )}
        </View>

        {/* Operational Stock Summary */}
        <View>
          <Text className="text-[13px] font-sansBold text-stone-500 uppercase tracking-wide mb-3">
            Operational Stock Summary
          </Text>
          <View className="flex-row flex-wrap justify-between">
            {data?.operationalStock?.length > 0 ? (
              data.operationalStock.map((stock: any, index: number) => (
                <View key={index} className="bg-white w-[48%] p-3.5 rounded-2xl mb-3 shadow-sm border border-stone-200">
                  <Text className="text-stone-400 text-[10px] uppercase font-sansBold tracking-wider mb-1" numberOfLines={1}>
                    {stock.materialCode || stock.materialName}
                  </Text>
                  <Text className="text-xl font-displayBold text-amber-600" numberOfLines={1} adjustsFontSizeToFit>
                    {stock.netQuantity.toLocaleString()} <Text className="text-xs font-sans text-stone-400">{stock.unitOfMeasure || 'kg'}</Text>
                  </Text>
                </View>
              ))
            ) : (
              <View className="w-full bg-white p-6 rounded-2xl items-center border border-stone-200">
                <Text className="text-stone-400 font-sans text-sm">No operational stock recorded.</Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
