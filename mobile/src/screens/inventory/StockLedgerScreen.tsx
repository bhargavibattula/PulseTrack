import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, FlatList, ActivityIndicator, RefreshControl, TouchableOpacity, Alert } from 'react-native';
import { api, apiErrorMessage } from '../../services/api';
import { Feather } from '@expo/vector-icons';
import MillSelector from '../../components/inputs/MillSelector';
import { useMillStore } from '../../store/useMillStore';
import { useAuthStore } from '../../store/useAuthStore';

export default function StockLedgerScreen() {
  const selectedMillId = useMillStore((s) => s.selectedMillId);
  const user = useAuthStore((s) => s.user);
  const canReverse = user?.role === 'SUPERVISOR' || user?.role === 'ADMIN';

  const [ledger, setLedger] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLedger = useCallback(async () => {
    if (!selectedMillId) return;
    try {
      const res = await api.get(`/stock/ledger?millId=${selectedMillId}`);
      setLedger(res.data.data || []);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedMillId]);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  const handleReverse = (tx: any) => {
    Alert.alert(
      'Reverse Stock Transaction',
      `Post an offsetting reversal entry for ${tx.quantity} kg (${tx.material?.name})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reverse',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.post('/stock/reverse', {
                transactionId: tx._id,
                reason: 'Supervisor reversal from mobile ledger',
                idempotencyKey: `REV-${tx._id}`,
              });
              await fetchLedger();
            } catch (err) {
              setError(apiErrorMessage(err));
            }
          },
        },
      ]
    );
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchLedger();
  };

  const renderItem = ({ item }: { item: any }) => {
    const isCredit = item.direction === 'IN';
    return (
      <View className="bg-white p-4 rounded-2xl mb-3 shadow-sm border border-stone-200 flex-row justify-between items-center">
        <View className="flex-1 pr-3">
          <View className="flex-row items-center space-x-2">
            <View className={`px-2.5 py-0.5 rounded-md ${isCredit ? 'bg-emerald-500/10' : 'bg-rose-500/10'}`}>
              <Text className={`text-[10px] font-sansBold ${isCredit ? 'text-emerald-700' : 'text-rose-700'}`}>
                {item.transactionType} ({item.direction})
              </Text>
            </View>
            <Text className="text-xs text-stone-400 font-sans">
              {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>

          <Text className="font-sansBold text-stone-900 text-sm mt-1.5">
            {item.workflowNode?.label || item.location?.name || 'Node / Location'}
            {item.batch?.batchNumber ? ` • ${item.batch.batchNumber}` : ''}
          </Text>
          <Text className="text-stone-500 text-xs mt-0.5 font-sans">
            {item.material?.name || item.material?.code || 'Material'} • By {item.createdBy?.name || 'User'}
          </Text>
          {canReverse && !item.isReversed && item.transactionType !== 'REVERSAL' && (
            <TouchableOpacity onPress={() => handleReverse(item)} className="mt-1.5 self-start">
              <Text className="text-[11px] font-sansBold text-red-600">Reverse Entry</Text>
            </TouchableOpacity>
          )}
        </View>

        <View className="items-end">
          <Text className={`text-lg font-displayBold ${isCredit ? 'text-emerald-600' : 'text-stone-900'}`}>
            {isCredit ? '+' : '-'}{item.quantity.toLocaleString()} <Text className="text-xs font-sans text-stone-400">kg</Text>
          </Text>
          <Text className="text-[10px] text-stone-400 font-sans mt-0.5">
            Ref: {item.referenceType?.substring(0, 14)}
          </Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-stone-50">
        <ActivityIndicator size="large" color="#F59E0B" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-stone-50 p-6">
      <View className="flex-row justify-between items-center mb-3">
        <View>
          <Text className="text-2xl font-displayExtraBold text-stone-900">Stock Ledger</Text>
          <Text className="text-stone-500 font-sans text-xs">Immutable audit trail of all physical movements</Text>
        </View>
        <View className="bg-amber-500/10 p-2.5 rounded-2xl">
          <Feather name="book-open" size={20} color="#F59E0B" />
        </View>
      </View>

      <MillSelector />

      {error ? (
        <View className="bg-red-50 p-4 rounded-2xl border border-red-200 mb-4">
          <Text className="text-red-700 text-xs font-sans">{error}</Text>
        </View>
      ) : null}

      <FlatList
        data={ledger}
        keyExtractor={(item) => item._id}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View className="bg-white p-8 rounded-2xl items-center justify-center border border-dashed border-stone-200 mt-8">
            <Feather name="inbox" size={40} color="#a8a29e" />
            <Text className="text-stone-500 font-sansMedium mt-3">No stock transactions posted yet.</Text>
          </View>
        }
      />
    </View>
  );
}
