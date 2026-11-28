import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import ErrorBanner from '../../components/feedback/ErrorBanner';
import { api, apiErrorMessage } from '../../services/api';

export default function BatchDetailScreen({ route, navigation }: any) {
  const { batchId } = route.params;
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    try {
      const res = await api.get(`/batches/${batchId}`);
      setData(res.data.data);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [batchId]);

  useFocusEffect(
    useCallback(() => {
      loadDetail();
    }, [loadDetail])
  );

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-stone-50">
        <ActivityIndicator size="large" color="#F59E0B" />
      </View>
    );
  }

  const batch = data?.batch;
  const bal = data?.materialBalance;

  return (
    <ScrollView className="flex-1 bg-stone-50 p-5">
      <ErrorBanner message={error} />

      {batch && (
        <View className="bg-white border border-stone-200 rounded-3xl p-5 mb-4 shadow-sm">
          <View className="flex-row justify-between items-start mb-2">
            <View>
              <Text className="text-xs font-sansBold text-amber-600 uppercase">
                {batch.mill?.name} • Workflow v{batch.workflowVersion?.versionNumber || 1}
              </Text>
              <Text className="text-2xl font-displayExtraBold text-stone-900">{batch.batchNumber}</Text>
              <Text className="text-xs font-sans text-stone-500">{batch.rawMaterial?.name}</Text>
            </View>
            <View className="bg-amber-100 px-3 py-1 rounded-full">
              <Text className="text-xs font-sansBold text-amber-800">{batch.status}</Text>
            </View>
          </View>

          <View className="flex-row mt-3">
            <TouchableOpacity
              onPress={() => navigation.navigate('MaterialTransfer', { batchId: batch._id })}
              className="flex-1 bg-amber-500 py-2.5 rounded-xl items-center mr-2"
            >
              <Text className="text-white font-sansBold text-xs">Transfer / Process</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('WorkflowGraph', { highlightBatchId: batch._id })}
              className="flex-1 bg-stone-900 py-2.5 rounded-xl items-center"
            >
              <Text className="text-white font-sansBold text-xs">Trace on Workflow</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Material Balance Card */}
      {bal && (
        <View className="bg-white border border-stone-200 rounded-3xl p-5 mb-4 shadow-sm">
          <Text className="text-xs font-sansBold text-stone-400 uppercase tracking-wider mb-3">
            Material Balance Accounting
          </Text>
          <View className="flex-row justify-between py-1.5 border-b border-stone-100">
            <Text className="text-xs font-sans text-stone-600">Total Input (Initial + Added)</Text>
            <Text className="text-xs font-sansBold text-stone-900">{bal.totalAvailableInputKg.toLocaleString()} kg</Text>
          </View>
          <View className="flex-row justify-between py-1.5 border-b border-stone-100">
            <Text className="text-xs font-sans text-stone-600">Finished Output ({bal.yieldPct}%)</Text>
            <Text className="text-xs font-sansBold text-emerald-700">{bal.finishedOutputKg.toLocaleString()} kg</Text>
          </View>
          <View className="flex-row justify-between py-1.5 border-b border-stone-100">
            <Text className="text-xs font-sans text-stone-600">Work in Progress (WIP)</Text>
            <Text className="text-xs font-sansBold text-amber-700">{bal.workInProgressKg.toLocaleString()} kg</Text>
          </View>
          <View className="flex-row justify-between py-1.5 border-b border-stone-100">
            <Text className="text-xs font-sans text-stone-600">Rejected Material ({bal.rejectionPct}%)</Text>
            <Text className="text-xs font-sansBold text-red-600">{bal.rejectedKg.toLocaleString()} kg</Text>
          </View>
          <View className="flex-row justify-between py-1.5 border-b border-stone-100">
            <Text className="text-xs font-sans text-stone-600">Process Loss</Text>
            <Text className="text-xs font-sansBold text-stone-700">{bal.processLossKg.toLocaleString()} kg</Text>
          </View>
          <View className="flex-row justify-between py-1.5">
            <Text className="text-xs font-sans text-stone-600">Returned / Reprocessing Volume</Text>
            <Text className="text-xs font-sansBold text-purple-700">{bal.returnedKg.toLocaleString()} kg</Text>
          </View>
        </View>
      )}

      {/* Active & Historical Lots (Genealogy) */}
      <View className="bg-white border border-stone-200 rounded-3xl p-5 mb-4 shadow-sm">
        <Text className="text-xs font-sansBold text-stone-400 uppercase tracking-wider mb-3">
          Material Lots Across Locations ({data?.lots?.length || 0})
        </Text>
        {data?.lots?.map((lot: any) => (
          <View key={lot._id} className="p-3 bg-stone-50 rounded-2xl mb-2 border border-stone-100">
            <View className="flex-row justify-between items-center">
              <Text className="font-sansBold text-stone-900 text-xs">
                {lot.currentNode?.label || 'Node'} • {lot.material?.name}
              </Text>
              <Text className="text-[10px] font-sansBold text-stone-500">{lot.status}</Text>
            </View>
            <Text className="text-[11px] font-sans text-stone-500 mt-0.5">
              {lot.lotNumber} • Remaining: {lot.remainingQtyKg} / {lot.initialQtyKg} kg
              {lot.parentLotIds?.length > 0 ? ` • Parents: ${lot.parentLotIds.length}` : ''}
            </Text>
          </View>
        ))}
      </View>

      {/* Complete Timeline */}
      <View className="bg-white border border-stone-200 rounded-3xl p-5 mb-8 shadow-sm">
        <Text className="text-xs font-sansBold text-stone-400 uppercase tracking-wider mb-3">
          Batch Timeline ({data?.events?.length || 0})
        </Text>
        {data?.events?.map((ev: any) => (
          <View key={ev._id} className="pl-3 border-l-2 border-amber-400 mb-3">
            <View className="flex-row justify-between items-center">
              <Text className="font-sansBold text-stone-900 text-xs">{ev.eventType}</Text>
              <Text className="text-[10px] font-sans text-stone-400">
                {new Date(ev.created_at).toLocaleString()}
              </Text>
            </View>
            <Text className="text-[11px] font-sans text-stone-600 mt-0.5">
              Input: {ev.inputQtyKg} kg • By: {ev.operator?.name || 'Operator'}
            </Text>
            {ev.outputs?.map((out: any, idx: number) => (
              <Text key={idx} className="text-[11px] font-sansBold text-emerald-700">
                → {out.destinationNode?.label} ({out.material?.name}): {out.qtyKg} kg [{out.outputKind}]
              </Text>
            ))}
            {ev.processLossQtyKg > 0 && (
              <Text className="text-[10px] font-sans text-stone-500">Process loss: {ev.processLossQtyKg} kg</Text>
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
