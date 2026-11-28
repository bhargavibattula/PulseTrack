import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import ScreenContainer from '../../components/feedback/ScreenContainer';
import MillSelector from '../../components/inputs/MillSelector';
import EmptyState from '../../components/feedback/EmptyState';
import ErrorBanner from '../../components/feedback/ErrorBanner';
import { api, apiErrorMessage } from '../../services/api';
import { useMillStore } from '../../store/useMillStore';
import type { ProductionBatchItem } from '../../types';

export default function BatchListScreen({ navigation }: any) {
  const selectedMillId = useMillStore((s) => s.selectedMillId);
  const [batches, setBatches] = useState<ProductionBatchItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBatches = useCallback(async () => {
    if (!selectedMillId) return;
    try {
      const statusParam = statusFilter !== 'ALL' ? `&status=${statusFilter}` : '';
      const res = await api.get(`/batches?millId=${selectedMillId}${statusParam}`);
      setBatches(res.data.data || []);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }, [selectedMillId, statusFilter]);

  useFocusEffect(
    useCallback(() => {
      loadBatches();
    }, [loadBatches])
  );

  return (
    <ScreenContainer scroll={false}>
      <View className="flex-row justify-between items-center mb-3">
        <View>
          <Text className="text-3xl font-displayExtraBold text-stone-900">Batches</Text>
          <Text className="text-stone-500 font-sans text-xs">Genealogy, WIP & material balance</Text>
        </View>
        <TouchableOpacity
          onPress={() => navigation.navigate('NewBatch')}
          className="bg-amber-500 px-3.5 py-2.5 rounded-2xl flex-row items-center shadow-sm"
        >
          <Feather name="plus" size={16} color="#fff" />
          <Text className="text-white font-sansBold text-xs ml-1">New Batch</Text>
        </TouchableOpacity>
      </View>

      <MillSelector />
      <ErrorBanner message={error} />

      <View className="flex-row mb-3">
        {['ALL', 'ACTIVE', 'COMPLETED', 'HOLD'].map((st) => (
          <TouchableOpacity
            key={st}
            onPress={() => setStatusFilter(st)}
            className={`mr-2 px-3 py-1.5 rounded-full border ${
              statusFilter === st ? 'bg-stone-900 border-stone-900' : 'bg-white border-stone-200'
            }`}
          >
            <Text className={`text-[11px] font-sansBold ${statusFilter === st ? 'text-white' : 'text-stone-600'}`}>
              {st}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={batches}
        keyExtractor={(item) => item._id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadBatches(); }} />}
        ListEmptyComponent={
          <EmptyState
            iconName="layers-outline"
            title="No batches in this mill"
            subtitle="Create a raw intake batch to start tracing production through machines and trolleys."
          />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => navigation.navigate('BatchDetail', { batchId: item._id })}
            className="bg-white border border-stone-200 rounded-3xl p-4 mb-3 shadow-sm"
          >
            <View className="flex-row justify-between items-center mb-1.5">
              <Text className="font-displayBold text-stone-900 text-base">{item.batchNumber}</Text>
              <View className={`px-2.5 py-0.5 rounded-full ${item.status === 'ACTIVE' ? 'bg-amber-100' : 'bg-emerald-100'}`}>
                <Text className={`text-[10px] font-sansBold ${item.status === 'ACTIVE' ? 'text-amber-800' : 'text-emerald-800'}`}>
                  {item.status}
                </Text>
              </View>
            </View>
            <Text className="text-stone-500 font-sans text-xs mb-2">
              {item.rawMaterial?.name || 'Raw Material'} • {new Date(item.created_at).toLocaleDateString()}
            </Text>
            <View className="flex-row justify-between pt-2 border-t border-stone-100">
              <View>
                <Text className="text-[10px] font-sans text-stone-400">Initial</Text>
                <Text className="font-sansBold text-stone-800 text-xs">{item.initialQtyKg.toLocaleString()} kg</Text>
              </View>
              <View>
                <Text className="text-[10px] font-sans text-stone-400">WIP</Text>
                <Text className="font-sansBold text-amber-700 text-xs">{item.currentWipQtyKg.toLocaleString()} kg</Text>
              </View>
              <View>
                <Text className="text-[10px] font-sans text-stone-400">Finished</Text>
                <Text className="font-sansBold text-emerald-700 text-xs">{item.finishedOutputQtyKg.toLocaleString()} kg</Text>
              </View>
              <View>
                <Text className="text-[10px] font-sans text-stone-400">Rejected</Text>
                <Text className="font-sansBold text-red-600 text-xs">{item.rejectedQtyKg.toLocaleString()} kg</Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />
    </ScreenContainer>
  );
}
