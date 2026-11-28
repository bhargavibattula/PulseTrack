import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Share } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import MillSelector from '../../components/inputs/MillSelector';
import ErrorBanner from '../../components/feedback/ErrorBanner';
import { api, apiErrorMessage } from '../../services/api';
import { useMillStore } from '../../store/useMillStore';

type ReportKind = 'BATCHES' | 'MACHINES' | 'INTERMEDIATE' | 'REJECTIONS';

export default function ReportsScreen() {
  const selectedMillId = useMillStore((s) => s.selectedMillId);
  const [kind, setKind] = useState<ReportKind>('BATCHES');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    if (!selectedMillId) return;
    setLoading(true);
    try {
      let endpoint = `/reports/batches?millId=${selectedMillId}`;
      if (kind === 'MACHINES') endpoint = `/reports/machines?millId=${selectedMillId}`;
      else if (kind === 'INTERMEDIATE') endpoint = `/reports/intermediate-inventory?millId=${selectedMillId}`;
      else if (kind === 'REJECTIONS') endpoint = `/reports/rejections-returns?millId=${selectedMillId}`;

      const res = await api.get(endpoint);
      if (kind === 'REJECTIONS') {
        const d = res.data.data || {};
        setRows([
          ...(d.rejections || []).map((r: any) => ({ ...r, _kind: 'REJECTION' })),
          ...(d.returns || []).map((r: any) => ({ ...r, _kind: 'RETURN' })),
        ]);
      } else {
        setRows(res.data.data || []);
      }
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedMillId, kind]);

  useFocusEffect(
    useCallback(() => {
      loadReport();
    }, [loadReport])
  );

  const handleExportCsv = async () => {
    if (!selectedMillId) return;
    try {
      let endpoint = `/reports/batches?millId=${selectedMillId}&format=csv`;
      if (kind === 'MACHINES') endpoint = `/reports/machines?millId=${selectedMillId}&format=csv`;
      else if (kind === 'INTERMEDIATE') endpoint = `/reports/intermediate-inventory?millId=${selectedMillId}&format=csv`;
      else if (kind === 'REJECTIONS') {
        await Share.share({ message: JSON.stringify(rows, null, 2), title: 'Porwal Agro Rejection & Return Report' });
        return;
      }

      const res = await api.get(endpoint, { responseType: 'text' });
      await Share.share({ message: String(res.data), title: `Porwal Agro ${kind} Report (CSV)` });
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  return (
    <ScrollView className="flex-1 bg-stone-50 p-5">
      <View className="flex-row justify-between items-center mb-1">
        <Text className="text-2xl font-displayExtraBold text-stone-900">Production Reports</Text>
        <TouchableOpacity
          onPress={handleExportCsv}
          className="bg-stone-900 px-3 py-2 rounded-xl flex-row items-center"
        >
          <Feather name="share" size={14} color="#fff" />
          <Text className="text-white text-xs font-sansBold ml-1.5">Export CSV</Text>
        </TouchableOpacity>
      </View>
      <Text className="text-stone-500 font-sans text-xs mb-4">
        Actual ledger-backed metrics (internal trolley moves never double-counted)
      </Text>

      <MillSelector />
      <ErrorBanner message={error} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
        <View className="flex-row">
          {[
            { id: 'BATCHES', label: 'Batches & Balance' },
            { id: 'MACHINES', label: 'Machine Throughput' },
            { id: 'INTERMEDIATE', label: 'Intermediate Stock' },
            { id: 'REJECTIONS', label: 'Rejections & Returns' },
          ].map((item) => (
            <TouchableOpacity
              key={item.id}
              onPress={() => setKind(item.id as ReportKind)}
              className={`mr-2 px-3.5 py-2 rounded-xl border ${
                kind === item.id ? 'bg-amber-500 border-amber-500' : 'bg-white border-stone-200'
              }`}
            >
              <Text className={`text-xs font-sansBold ${kind === item.id ? 'text-white' : 'text-stone-700'}`}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {loading ? (
        <View className="py-12 items-center">
          <ActivityIndicator size="large" color="#F59E0B" />
        </View>
      ) : rows.length === 0 ? (
        <View className="bg-white border border-stone-200 rounded-2xl p-6 items-center">
          <Text className="text-stone-400 font-sans text-xs">No records found for this report.</Text>
        </View>
      ) : (
        rows.map((r, idx) => (
          <View key={idx} className="bg-white border border-stone-200 rounded-2xl p-4 mb-3 shadow-sm">
            {kind === 'BATCHES' && (
              <>
                <View className="flex-row justify-between items-center mb-1">
                  <Text className="font-sansBold text-stone-900 text-sm">{r.batchNumber}</Text>
                  <Text className="text-xs font-sansBold text-emerald-700">Yield: {r.yieldPct}%</Text>
                </View>
                <Text className="text-xs font-sans text-stone-500">
                  In: {r.initialQtyKg} kg • WIP: {r.currentWipQtyKg} kg • Out: {r.finishedOutputQtyKg} kg • Rej: {r.rejectedQtyKg} kg
                </Text>
              </>
            )}
            {kind === 'MACHINES' && (
              <>
                <View className="flex-row justify-between items-center mb-1">
                  <Text className="font-sansBold text-stone-900 text-sm">{r.label}</Text>
                  <Text className="font-displayBold text-amber-600 text-sm">{r.totalReceivedKg} kg</Text>
                </View>
                <Text className="text-xs font-sans text-stone-500">
                  Type: {r.nodeType} • Events: {r.eventCount}
                </Text>
              </>
            )}
            {kind === 'INTERMEDIATE' && (
              <>
                <View className="flex-row justify-between items-center mb-1">
                  <Text className="font-sansBold text-stone-900 text-sm">{r.nodeLabel}</Text>
                  <Text className="font-displayBold text-amber-600 text-sm">{r.remainingQtyKg} kg</Text>
                </View>
                <Text className="text-xs font-sans text-stone-500">
                  {r.materialName} ({r.classification}) • Batch: {r.batchNumber}
                </Text>
              </>
            )}
            {kind === 'REJECTIONS' && (
              <>
                <View className="flex-row justify-between items-center mb-1">
                  <Text className="font-sansBold text-stone-900 text-sm">
                    [{r._kind}] {r.originatingNode?.label} → {r.destinationNode?.label}
                  </Text>
                  <Text className="font-displayBold text-red-600 text-sm">{r.quantityKg} kg</Text>
                </View>
                <Text className="text-xs font-sans text-stone-500">
                  Batch: {r.batch?.batchNumber} • {r.reason}
                </Text>
              </>
            )}
          </View>
        ))
      )}
      <View className="h-8" />
    </ScrollView>
  );
}
