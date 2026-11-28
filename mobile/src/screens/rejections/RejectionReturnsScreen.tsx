import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import MillSelector from '../../components/inputs/MillSelector';
import ErrorBanner from '../../components/feedback/ErrorBanner';
import { api, apiErrorMessage } from '../../services/api';
import { useMillStore } from '../../store/useMillStore';
import { useAuthStore } from '../../store/useAuthStore';

export default function RejectionReturnsScreen() {
  const selectedMillId = useMillStore((s) => s.selectedMillId);
  const user = useAuthStore((s) => s.user);
  const isSupervisorOrAdmin = user?.role === 'SUPERVISOR' || user?.role === 'ADMIN';

  const [tab, setTab] = useState<'REJECTIONS' | 'RETURNS'>('REJECTIONS');
  const [rejections, setRejections] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!selectedMillId) return;
    try {
      const [rejRes, retRes] = await Promise.all([
        api.get(`/batches/mill/${selectedMillId}/rejections`),
        api.get(`/batches/mill/${selectedMillId}/reprocessing`),
      ]);
      setRejections(rejRes.data.data || []);
      setReturns(retRes.data.data || []);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }, [selectedMillId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleDisposalUpdate = async (id: string, disposalStatus: string) => {
    try {
      await api.patch(`/batches/rejections/${id}/disposal`, { disposalStatus });
      await loadData();
      Alert.alert('Updated', `Rejection status updated to ${disposalStatus}.`);
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-stone-50 p-5"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}
    >
      <Text className="text-2xl font-displayExtraBold text-stone-900 mb-1">Rejections & Returns</Text>
      <Text className="text-stone-500 font-sans text-xs mb-4">
        Tracked separately — rejected stock is never silently discarded
      </Text>

      <MillSelector />
      <ErrorBanner message={error} />

      <View className="flex-row mb-4">
        <TouchableOpacity
          onPress={() => setTab('REJECTIONS')}
          className={`flex-1 py-2.5 rounded-xl items-center mr-2 border ${
            tab === 'REJECTIONS' ? 'bg-red-600 border-red-600' : 'bg-white border-stone-200'
          }`}
        >
          <Text className={`text-xs font-sansBold ${tab === 'REJECTIONS' ? 'text-white' : 'text-stone-700'}`}>
            Rejections ({rejections.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab('RETURNS')}
          className={`flex-1 py-2.5 rounded-xl items-center border ${
            tab === 'RETURNS' ? 'bg-purple-700 border-purple-700' : 'bg-white border-stone-200'
          }`}
        >
          <Text className={`text-xs font-sansBold ${tab === 'RETURNS' ? 'text-white' : 'text-stone-700'}`}>
            Returns / Reprocess ({returns.length})
          </Text>
        </TouchableOpacity>
      </View>

      {tab === 'REJECTIONS' ? (
        rejections.length === 0 ? (
          <View className="bg-white border border-stone-200 rounded-2xl p-6 items-center">
            <Text className="text-stone-400 font-sans text-xs">No rejection records for this mill.</Text>
          </View>
        ) : (
          rejections.map((r) => (
            <View key={r._id} className="bg-white border border-stone-200 rounded-2xl p-4 mb-3 shadow-sm">
              <View className="flex-row justify-between items-center mb-1">
                <Text className="font-sansBold text-stone-900 text-sm">
                  {r.originatingNode?.label} → {r.destinationNode?.label}
                </Text>
                <Text className="font-displayBold text-red-600 text-base">{r.quantityKg} kg</Text>
              </View>
              <Text className="text-xs font-sans text-stone-500">
                Batch: {r.batch?.batchNumber} • {r.material?.name} • Status: {r.disposalStatus}
              </Text>
              <Text className="text-xs font-sans text-stone-600 mt-1">Reason: {r.reason}</Text>

              {isSupervisorOrAdmin && (
                <View className="flex-row flex-wrap mt-3 pt-2 border-t border-stone-100">
                  {['STORED', 'REPROCESSED', 'SOLD', 'DISPOSED'].map((st) => (
                    <TouchableOpacity
                      key={st}
                      onPress={() => handleDisposalUpdate(r._id, st)}
                      className={`mr-1.5 mb-1 px-2.5 py-1 rounded-lg border ${
                        r.disposalStatus === st ? 'bg-stone-900 border-stone-900' : 'bg-stone-50 border-stone-200'
                      }`}
                    >
                      <Text className={`text-[10px] font-sansBold ${r.disposalStatus === st ? 'text-white' : 'text-stone-600'}`}>
                        {st}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          ))
        )
      ) : returns.length === 0 ? (
        <View className="bg-white border border-stone-200 rounded-2xl p-6 items-center">
          <Text className="text-stone-400 font-sans text-xs">No return / reprocessing records for this mill.</Text>
        </View>
      ) : (
        returns.map((r) => (
          <View key={r._id} className="bg-white border border-stone-200 rounded-2xl p-4 mb-3 shadow-sm">
            <View className="flex-row justify-between items-center mb-1">
              <Text className="font-sansBold text-stone-900 text-sm">
                {r.originatingNode?.label} → {r.destinationNode?.label}
              </Text>
              <Text className="font-displayBold text-purple-700 text-base">{r.quantityKg} kg</Text>
            </View>
            <Text className="text-xs font-sans text-stone-500">
              Batch: {r.batch?.batchNumber} • {r.material?.name} • {r.status}
            </Text>
            <Text className="text-xs font-sans text-stone-600 mt-1">Reason: {r.reason}</Text>
          </View>
        ))
      )}
      <View className="h-8" />
    </ScrollView>
  );
}
