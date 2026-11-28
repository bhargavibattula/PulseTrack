import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Alert, ActivityIndicator } from 'react-native';
import MillSelector from '../../components/inputs/MillSelector';
import SearchablePicker from '../../components/inputs/SearchablePicker';
import NumericInput from '../../components/inputs/NumericInput';
import TextField from '../../components/inputs/TextField';
import PrimaryButton from '../../components/feedback/PrimaryButton';
import ErrorBanner from '../../components/feedback/ErrorBanner';
import { api, apiErrorMessage } from '../../services/api';
import { useMillStore } from '../../store/useMillStore';

export default function NewBatchScreen({ navigation }: any) {
  const selectedMillId = useMillStore((s) => s.selectedMillId);
  const [materials, setMaterials] = useState<any[]>([]);
  const [intakeNodes, setIntakeNodes] = useState<any[]>([]);
  const [rawMaterialId, setRawMaterialId] = useState('');
  const [intakeNodeId, setIntakeNodeId] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [qtyKg, setQtyKg] = useState('');
  const [moisturePct, setMoisturePct] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadMasters() {
      if (!selectedMillId) return;
      setLoading(true);
      try {
        const res = await api.get(`/master-data/all?millId=${selectedMillId}`);
        const mats = (res.data.data?.materials || []).filter((m: any) =>
          ['RAW', 'KACHHA'].includes(m.classification || m.type)
        );
        const allMats = mats.length ? mats : res.data.data?.materials || [];
        const nodes = (res.data.data?.workflowNodes || []).filter((n: any) => n.nodeType === 'INTAKE');
        setMaterials(allMats);
        setIntakeNodes(nodes);
        if (allMats.length) setRawMaterialId(allMats[0]._id);
        if (nodes.length) setIntakeNodeId(nodes[0]._id);
      } catch (err) {
        setError(apiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    loadMasters();
  }, [selectedMillId]);

  const handleSubmit = async () => {
    setError(null);
    const qty = parseFloat(qtyKg);
    if (!selectedMillId) return setError('Select a mill first.');
    if (!rawMaterialId) return setError('Select a raw material.');
    if (isNaN(qty) || qty <= 0) return setError('Quantity must be greater than 0.');

    const moist = moisturePct.trim() ? parseFloat(moisturePct) : null;
    if (moist !== null && (isNaN(moist) || moist < 0 || moist > 100)) {
      return setError('Moisture must be between 0% and 100%.');
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `BATCH-${selectedMillId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await api.post('/batches', {
        millId: selectedMillId,
        rawMaterialId,
        intakeNodeId: intakeNodeId || undefined,
        batchNumber: batchNumber.trim() || undefined,
        initialQtyKg: qty,
        moisturePct: moist,
        notes: notes.trim() || undefined,
        idempotencyKey,
      });
      Alert.alert('Batch Created', `Batch ${res.data.data.batch.batchNumber} created at Intake.`, [
        { text: 'OK', onPress: () => navigation.goBack() },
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
        <Text className="text-2xl font-displayExtraBold text-stone-900 mb-1">Start Production Batch</Text>
        <Text className="text-stone-500 font-sans text-xs mb-4">
          Creates a traceable batch & material lot at the mill intake node
        </Text>

        <MillSelector />
        <ErrorBanner message={error} />

        <SearchablePicker
          label="Raw Material"
          items={materials.map((m) => ({ _id: m._id, name: `${m.name} (${m.classification || m.type})` }))}
          selectedId={rawMaterialId}
          onSelect={setRawMaterialId}
        />

        {intakeNodes.length > 0 && (
          <SearchablePicker
            label="Intake Point"
            items={intakeNodes.map((n) => ({ _id: n._id, name: n.label }))}
            selectedId={intakeNodeId}
            onSelect={setIntakeNodeId}
          />
        )}

        <TextField
          label="Batch Number (Optional - auto-generated if blank)"
          value={batchNumber}
          onChangeText={setBatchNumber}
          placeholder="e.g. APPL-2026-001"
        />

        <NumericInput label="Initial Weight (kg)" value={qtyKg} onChangeText={setQtyKg} suffix="kg" />
        <NumericInput
          label="Input Moisture % (Optional, >10% applies standard deduction)"
          value={moisturePct}
          onChangeText={setMoisturePct}
          suffix="%"
        />
        <TextField label="Notes (Optional)" value={notes} onChangeText={setNotes} placeholder="Lot / vehicle / supplier info" />

        <PrimaryButton label="Create Intake Batch" onPress={handleSubmit} loading={submitting} />
      </View>
    </ScrollView>
  );
}
