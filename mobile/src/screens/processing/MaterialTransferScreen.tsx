import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { Feather } from '@expo/vector-icons';
import MillSelector from '../../components/inputs/MillSelector';
import SearchablePicker from '../../components/inputs/SearchablePicker';
import NumericInput from '../../components/inputs/NumericInput';
import TextField from '../../components/inputs/TextField';
import PrimaryButton from '../../components/feedback/PrimaryButton';
import ErrorBanner from '../../components/feedback/ErrorBanner';
import { api, apiErrorMessage } from '../../services/api';
import { useMillStore } from '../../store/useMillStore';

interface OutputRow {
  destinationNodeId: string;
  materialId: string;
  qtyKg: string;
  outputKind: string;
  reason: string;
}

const EVENT_TYPES = [
  'TRANSFER',
  'SPLIT',
  'SEPARATION',
  'SORTEX',
  'POLISHING',
  'REJECTION',
  'RETURN',
  'REPROCESSING',
  'FINAL_OUTPUT',
];

export default function MaterialTransferScreen({ route, navigation }: any) {
  const selectedMillId = useMillStore((s) => s.selectedMillId);
  const preselectedBatchId = route?.params?.batchId || null;

  const [lots, setLots] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [validConnections, setValidConnections] = useState<any[]>([]);

  const [selectedLotId, setSelectedLotId] = useState('');
  const [transferQty, setTransferQty] = useState('');
  const [eventType, setEventType] = useState('TRANSFER');
  const [outputs, setOutputs] = useState<OutputRow[]>([
    { destinationNodeId: '', materialId: '', qtyKg: '', outputKind: 'NORMAL', reason: '' },
  ]);
  const [processLossQty, setProcessLossQty] = useState('0');
  const [remarks, setRemarks] = useState('');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLotsAndMasters = useCallback(async () => {
    if (!selectedMillId) return;
    setLoading(true);
    try {
      const batchParam = preselectedBatchId ? `?batchId=${preselectedBatchId}` : '';
      const [lotsRes, masterRes] = await Promise.all([
        api.get(`/batches/mill/${selectedMillId}/lots${batchParam}`),
        api.get(`/master-data/all?millId=${selectedMillId}`),
      ]);
      const fetchedLots = lotsRes.data.data || [];
      const fetchedMats = masterRes.data.data?.materials || [];
      setLots(fetchedLots);
      setMaterials(fetchedMats);

      if (fetchedLots.length > 0) {
        const first = fetchedLots[0];
        setSelectedLotId(first._id);
        setTransferQty(String(first.remainingQtyKg));
      } else {
        setSelectedLotId('');
        setTransferQty('');
        setValidConnections([]);
      }
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedMillId, preselectedBatchId]);

  useEffect(() => {
    loadLotsAndMasters();
  }, [loadLotsAndMasters]);

  const selectedLot = useMemo(
    () => lots.find((l) => l._id === selectedLotId) || null,
    [lots, selectedLotId]
  );

  // Fetch ONLY valid verified destinations when source lot changes
  useEffect(() => {
    async function loadDestinations() {
      if (!selectedMillId || !selectedLot?.currentNode?._id) {
        setValidConnections([]);
        return;
      }
      try {
        const res = await api.get(
          `/workflows/mill/${selectedMillId}/nodes/${selectedLot.currentNode._id}/destinations`
        );
        const conns = res.data.data || [];
        setValidConnections(conns);
        if (conns.length > 0) {
          const defaultDest = conns[0].destinationNode._id;
          const defaultMat = selectedLot.material?._id || materials[0]?._id || '';
          setOutputs([
            {
              destinationNodeId: defaultDest,
              materialId: defaultMat,
              qtyKg: String(selectedLot.remainingQtyKg),
              outputKind: inferKind(conns[0].connectionType),
              reason: '',
            },
          ]);
        } else {
          setOutputs([{ destinationNodeId: '', materialId: '', qtyKg: '', outputKind: 'NORMAL', reason: '' }]);
        }
      } catch (err) {
        setError(apiErrorMessage(err));
      }
    }
    loadDestinations();
  }, [selectedMillId, selectedLot, materials]);

  function inferKind(connType: string) {
    if (connType === 'REJECTION') return 'REJECTION';
    if (connType === 'RETURN' || connType === 'REPROCESSING') return 'RETURN';
    if (connType === 'FINAL_OUTPUT') return 'FINISHED';
    if (connType === 'MATERIAL_SEPARATION') return 'SEPARATED';
    return 'NORMAL';
  }

  const destinationItems = useMemo(() => {
    const map = new Map<string, any>();
    for (const c of validConnections) {
      const dest = c.destinationNode;
      if (dest && !map.has(dest._id)) {
        map.set(dest._id, {
          _id: dest._id,
          name: `${dest.label}${c.materialLabel ? ` [${c.materialLabel}]` : ''} (${c.clientStepRef})`,
          connection: c,
        });
      }
    }
    return Array.from(map.values());
  }, [validConnections]);

  const inputNum = parseFloat(transferQty) || 0;
  const lossNum = parseFloat(processLossQty) || 0;
  const totalOutputsNum = outputs.reduce((sum, o) => sum + (parseFloat(o.qtyKg) || 0), 0);
  const balanceDiff = Math.round((inputNum - (totalOutputsNum + lossNum)) * 1000) / 1000;

  const updateOutputRow = (idx: number, patch: Partial<OutputRow>) => {
    setOutputs((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const addOutputRow = () => {
    const firstDest = destinationItems[0]?._id || '';
    const defaultMat = selectedLot?.material?._id || materials[0]?._id || '';
    setOutputs((prev) => [
      ...prev,
      { destinationNodeId: firstDest, materialId: defaultMat, qtyKg: '', outputKind: 'NORMAL', reason: '' },
    ]);
  };

  const removeOutputRow = (idx: number) => {
    if (outputs.length <= 1) return;
    setOutputs((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    setError(null);
    if (!selectedMillId || !selectedLot) {
      return setError('Please select a mill and an available source lot.');
    }
    if (inputNum <= 0 || inputNum > selectedLot.remainingQtyKg) {
      return setError(`Transfer quantity must be > 0 and <= available (${selectedLot.remainingQtyKg} kg).`);
    }
    if (Math.abs(balanceDiff) > 0.001) {
      return setError(`Material balance mismatch: difference is ${balanceDiff} kg. Input must equal Outputs + Process Loss.`);
    }
    for (const o of outputs) {
      if (!o.destinationNodeId || !o.materialId || !(parseFloat(o.qtyKg) > 0)) {
        return setError('Every output row must have a valid destination, material, and positive quantity.');
      }
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `EVT-${selectedLot._id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const batchId = selectedLot.batch?._id || selectedLot.batch;
      await api.post(`/batches/${batchId}/events`, {
        millId: selectedMillId,
        sourceLots: [{ lotId: selectedLot._id, qtyKg: inputNum }],
        outputs: outputs.map((o) => ({
          destinationNodeId: o.destinationNodeId,
          materialId: o.materialId,
          qtyKg: parseFloat(o.qtyKg),
          outputKind: o.outputKind,
          reason: o.reason || remarks || undefined,
        })),
        processLossQtyKg: lossNum,
        eventType,
        remarks: remarks.trim() || undefined,
        idempotencyKey,
      });

      Alert.alert('Confirmed', 'Material movement recorded atomically in ledger.', [
        {
          text: 'OK',
          onPress: () => {
            loadLotsAndMasters();
            if (navigation?.canGoBack()) navigation.goBack();
          },
        },
      ]);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-stone-50">
        <ActivityIndicator size="large" color="#F59E0B" />
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-stone-50 p-5">
      <View className="bg-white border border-stone-200 rounded-3xl p-5 shadow-sm mb-8">
        <Text className="text-2xl font-displayExtraBold text-stone-900 mb-1">Material Transfer</Text>
        <Text className="text-stone-500 font-sans text-xs mb-4">
          Workflow-validated routing (only verified active mill routes allowed)
        </Text>

        <MillSelector />
        <ErrorBanner message={error} />

        {lots.length === 0 ? (
          <View className="bg-amber-50 border border-amber-200 rounded-2xl p-4 my-3">
            <Text className="font-sansBold text-amber-900 text-xs mb-1">No Available Lots</Text>
            <Text className="font-sans text-amber-800 text-xs">
              Create a new raw intake batch first to begin transferring material through this mill.
            </Text>
          </View>
        ) : (
          <>
            <SearchablePicker
              label="Source Lot & Current Machine/Node"
              items={lots.map((l) => ({
                _id: l._id,
                name: `${l.currentNode?.label} • ${l.batch?.batchNumber} • ${l.material?.name} (${l.remainingQtyKg} kg)`,
              }))}
              selectedId={selectedLotId}
              onSelect={(id) => {
                setSelectedLotId(id);
                const found = lots.find((x) => x._id === id);
                if (found) setTransferQty(String(found.remainingQtyKg));
              }}
            />

            <NumericInput
              label={`Quantity to Process / Transfer (Avail: ${selectedLot?.remainingQtyKg || 0} kg)`}
              value={transferQty}
              onChangeText={setTransferQty}
              suffix="kg"
            />

            <Text className="text-stone-600 font-sansBold text-xs mb-1.5">Operation Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
              <View className="flex-row">
                {EVENT_TYPES.map((et) => (
                  <TouchableOpacity
                    key={et}
                    onPress={() => setEventType(et)}
                    className={`mr-1.5 px-3 py-1.5 rounded-xl border ${
                      eventType === et ? 'bg-stone-900 border-stone-900' : 'bg-stone-50 border-stone-200'
                    }`}
                  >
                    <Text className={`text-[11px] font-sansBold ${eventType === et ? 'text-white' : 'text-stone-600'}`}>
                      {et}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            {destinationItems.length === 0 ? (
              <View className="bg-stone-100 border border-stone-200 rounded-2xl p-4 mb-4">
                <Text className="text-xs font-sansBold text-stone-700">End of Verified Workflow Path</Text>
                <Text className="text-xs font-sans text-stone-500 mt-0.5">
                  No active verified outgoing connections exist from {selectedLot?.currentNode?.label}.
                </Text>
              </View>
            ) : (
              <>
                <View className="flex-row justify-between items-center mb-2">
                  <Text className="text-xs font-sansBold text-stone-600 uppercase">Destination Outputs</Text>
                  <TouchableOpacity onPress={addOutputRow} className="flex-row items-center bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                    <Feather name="plus" size={12} color="#B45309" />
                    <Text className="text-[11px] font-sansBold text-amber-800 ml-1">Split / Add Output</Text>
                  </TouchableOpacity>
                </View>

                {outputs.map((row, idx) => (
                  <View key={idx} className="bg-stone-50 border border-stone-200 rounded-2xl p-3 mb-3">
                    <View className="flex-row justify-between items-center mb-2">
                      <Text className="text-xs font-sansBold text-stone-700">Output #{idx + 1}</Text>
                      {outputs.length > 1 && (
                        <TouchableOpacity onPress={() => removeOutputRow(idx)}>
                          <Feather name="trash-2" size={14} color="#DC2626" />
                        </TouchableOpacity>
                      )}
                    </View>

                    <SearchablePicker
                      label="Valid Verified Destination"
                      items={destinationItems}
                      selectedId={row.destinationNodeId}
                      onSelect={(destId) => {
                        const item = destinationItems.find((d) => d._id === destId);
                        updateOutputRow(idx, {
                          destinationNodeId: destId,
                          outputKind: item?.connection ? inferKind(item.connection.connectionType) : row.outputKind,
                        });
                      }}
                    />

                    <SearchablePicker
                      label="Material Classification"
                      items={materials.map((m) => ({
                        _id: m._id,
                        name: `${m.name} (${m.classification || m.type})`,
                      }))}
                      selectedId={row.materialId}
                      onSelect={(matId) => updateOutputRow(idx, { materialId: matId })}
                    />

                    <NumericInput
                      label="Output Weight (kg)"
                      value={row.qtyKg}
                      onChangeText={(val) => updateOutputRow(idx, { qtyKg: val })}
                      suffix="kg"
                    />
                  </View>
                ))}

                <NumericInput
                  label="Recorded Process Loss (kg)"
                  value={processLossQty}
                  onChangeText={setProcessLossQty}
                  suffix="kg"
                />

                {/* Balance Summary */}
                <View
                  className={`p-3.5 rounded-2xl border mb-4 ${
                    Math.abs(balanceDiff) <= 0.001
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-red-50 border-red-200'
                  }`}
                >
                  <Text
                    className={`text-xs font-sansBold ${
                      Math.abs(balanceDiff) <= 0.001 ? 'text-emerald-800' : 'text-red-700'
                    }`}
                  >
                    Balance Check: Input {inputNum} kg vs Accounted {totalOutputsNum + lossNum} kg (Diff: {balanceDiff} kg)
                  </Text>
                </View>

                <TextField
                  label="Remarks / Reason"
                  value={remarks}
                  onChangeText={setRemarks}
                  placeholder="Optional operator remarks or rejection reason"
                />

                <PrimaryButton
                  label="Confirm Atomic Transfer"
                  onPress={handleSubmit}
                  loading={submitting}
                />
              </>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}
