import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import ErrorBanner from '../../components/feedback/ErrorBanner';
import { api, apiErrorMessage } from '../../services/api';

const MANUAL_STATUSES = ['IDLE', 'ACTIVE', 'MAINTENANCE', 'HOLD'];

export default function NodeDetailScreen({ route, navigation }: any) {
  const { millId, nodeId } = route.params;
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetails = useCallback(async () => {
    try {
      const res = await api.get(`/workflows/mill/${millId}/nodes/${nodeId}/details`);
      setData(res.data.data);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [millId, nodeId]);

  useFocusEffect(
    useCallback(() => {
      loadDetails();
    }, [loadDetails])
  );

  const handleStatusUpdate = async (newStatus: string) => {
    setUpdatingStatus(true);
    try {
      await api.patch(`/workflows/nodes/${nodeId}/status`, { manualStatus: newStatus });
      await loadDetails();
      Alert.alert('Updated', `Manually recorded status updated to ${newStatus}.`);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-stone-50">
        <ActivityIndicator size="large" color="#F59E0B" />
      </View>
    );
  }

  const node = data?.node;

  return (
    <ScrollView className="flex-1 bg-stone-50 p-5">
      <ErrorBanner message={error} />

      {node && (
        <View className="bg-white border border-stone-200 rounded-3xl p-5 mb-4 shadow-sm">
          <View className="flex-row justify-between items-start mb-2">
            <View className="flex-1 mr-2">
              <Text className="text-xs font-sansBold text-amber-600 uppercase">{node.mill?.name} • {node.nodeType}</Text>
              <Text className="text-2xl font-displayExtraBold text-stone-900 mt-0.5">{node.label}</Text>
              <Text className="text-xs font-sans text-stone-400">
                Code: {node.nodeCode} {node.machineNumber ? `• Machine #${node.machineNumber}` : ''}
              </Text>
            </View>
            <View className="bg-stone-100 px-3 py-1 rounded-full">
              <Text className="text-xs font-sansBold text-stone-700">{node.idleTimeFormatted}</Text>
            </View>
          </View>

          {node.clientNotes && (
            <View className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 mt-2">
              <Text className="text-xs font-sans text-amber-900">{node.clientNotes}</Text>
            </View>
          )}

          {/* Manual Status (Explicitly non-telemetry) */}
          <View className="mt-4 pt-3 border-t border-stone-100">
            <Text className="text-[11px] font-sansBold text-stone-400 uppercase mb-2">
              Manually Recorded Status (No Live Sensor Telemetry)
            </Text>
            <View className="flex-row flex-wrap">
              {MANUAL_STATUSES.map((st) => {
                const active = node.manualStatus === st;
                return (
                  <TouchableOpacity
                    key={st}
                    disabled={updatingStatus}
                    onPress={() => handleStatusUpdate(st)}
                    className={`mr-2 mb-2 px-3 py-1.5 rounded-xl border ${
                      active ? 'bg-amber-500 border-amber-500' : 'bg-stone-50 border-stone-200'
                    }`}
                  >
                    <Text className={`text-xs font-sansBold ${active ? 'text-white' : 'text-stone-700'}`}>{st}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      )}

      {/* Active Lots / Available Material */}
      <View className="bg-white border border-stone-200 rounded-3xl p-5 mb-4 shadow-sm">
        <Text className="text-xs font-sansBold text-stone-400 uppercase tracking-wider mb-3">
          Available Material Lots ({data?.activeLots?.length || 0})
        </Text>
        {data?.activeLots?.length ? (
          data.activeLots.map((lot: any) => (
            <TouchableOpacity
              key={lot._id}
              onPress={() => navigation.navigate('BatchDetail', { batchId: lot.batch?._id || lot.batch })}
              className="p-3 bg-stone-50 rounded-2xl mb-2 flex-row justify-between items-center border border-stone-100"
            >
              <View className="flex-1 mr-2">
                <Text className="font-sansBold text-stone-900 text-xs">{lot.material?.name} ({lot.material?.classification})</Text>
                <Text className="text-stone-500 font-sans text-[11px]">
                  Batch: {lot.batch?.batchNumber} • Lot: {lot.lotNumber}
                </Text>
              </View>
              <Text className="font-displayBold text-amber-600 text-base">
                {lot.remainingQtyKg?.toLocaleString()} kg
              </Text>
            </TouchableOpacity>
          ))
        ) : (
          <Text className="text-stone-400 font-sans text-xs">No active material lots at this node.</Text>
        )}
      </View>

      {/* Incoming & Outgoing Connections */}
      <View className="bg-white border border-stone-200 rounded-3xl p-5 mb-4 shadow-sm">
        <Text className="text-xs font-sansBold text-stone-400 uppercase tracking-wider mb-2">
          Incoming Routes ({data?.incoming?.length || 0})
        </Text>
        {data?.incoming?.map((c: any) => (
          <View key={c._id} className="flex-row justify-between items-center py-2 border-b border-stone-100">
            <Text className="text-xs font-sansBold text-stone-800 flex-1">
              {c.sourceNode?.label} → Here {c.materialLabel ? `(${c.materialLabel})` : ''}
            </Text>
            <Text className={`text-[10px] font-sansBold ${c.verificationStatus === 'VERIFIED' ? 'text-emerald-700' : 'text-red-600'}`}>
              {c.verificationStatus}
            </Text>
          </View>
        ))}

        <Text className="text-xs font-sansBold text-stone-400 uppercase tracking-wider mt-4 mb-2">
          Outgoing Routes ({data?.outgoing?.length || 0})
        </Text>
        {data?.outgoing?.map((c: any) => (
          <View key={c._id} className="flex-row justify-between items-center py-2 border-b border-stone-100">
            <Text className="text-xs font-sansBold text-stone-800 flex-1">
              Here → {c.destinationNode?.label} {c.materialLabel ? `(${c.materialLabel})` : ''}
            </Text>
            <Text className={`text-[10px] font-sansBold ${c.verificationStatus === 'VERIFIED' ? 'text-emerald-700' : 'text-red-600'}`}>
              {c.verificationStatus}
            </Text>
          </View>
        ))}
      </View>

      {/* Recent Node Transactions */}
      <View className="bg-white border border-stone-200 rounded-3xl p-5 mb-8 shadow-sm">
        <Text className="text-xs font-sansBold text-stone-400 uppercase tracking-wider mb-3">
          Recent Transfers & Processing History
        </Text>
        {data?.transactions?.length ? (
          data.transactions.slice(0, 12).map((tx: any) => (
            <View key={tx._id} className="flex-row justify-between items-center py-2 border-b border-stone-100">
              <View className="flex-1 mr-2">
                <Text className="text-xs font-sansBold text-stone-800">
                  {tx.transactionType} ({tx.direction}) • {tx.material?.name}
                </Text>
                <Text className="text-[10px] font-sans text-stone-400">
                  {tx.batch?.batchNumber || 'No Batch'} • {new Date(tx.created_at).toLocaleString()}
                </Text>
              </View>
              <Text className={`font-displayBold text-sm ${tx.direction === 'IN' ? 'text-emerald-700' : 'text-red-600'}`}>
                {tx.direction === 'IN' ? '+' : '-'}{tx.quantity} kg
              </Text>
            </View>
          ))
        ) : (
          <Text className="text-stone-400 font-sans text-xs">No transactions recorded for this node yet.</Text>
        )}
      </View>
    </ScrollView>
  );
}
