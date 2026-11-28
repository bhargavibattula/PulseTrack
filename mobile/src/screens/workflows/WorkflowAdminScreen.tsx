import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import MillSelector from '../../components/inputs/MillSelector';
import ErrorBanner from '../../components/feedback/ErrorBanner';
import PrimaryButton from '../../components/feedback/PrimaryButton';
import { api, apiErrorMessage } from '../../services/api';
import { useMillStore } from '../../store/useMillStore';

export default function WorkflowAdminScreen() {
  const selectedMillId = useMillStore((s) => s.selectedMillId);
  const [versions, setVersions] = useState<any[]>([]);
  const [clarifications, setClarifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [responseNotes, setResponseNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!selectedMillId) return;
    try {
      const [vRes, cRes] = await Promise.all([
        api.get(`/workflows/mill/${selectedMillId}/versions`),
        api.get(`/workflows/mill/${selectedMillId}/clarifications`),
      ]);
      setVersions(vRes.data.data || []);
      setClarifications(cRes.data.data || []);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedMillId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleCloneDraft = async () => {
    if (!selectedMillId) return;
    setBusyId('NEW_DRAFT');
    try {
      await api.post(`/workflows/mill/${selectedMillId}/versions/draft`, {});
      await loadData();
      Alert.alert('Draft Created', 'Cloned current workflow into a new editable DRAFT version.');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleValidate = async (versionId: string) => {
    setBusyId(versionId);
    try {
      const res = await api.get(`/workflows/versions/${versionId}/validate`);
      const v = res.data.data;
      Alert.alert(
        v.valid ? 'Validation Passed' : 'Validation Issues',
        `Nodes: ${v.summary.totalNodes}\nVerified Active Routes: ${v.summary.verifiedActiveConnections}\nPending Clarification: ${v.summary.pendingClarificationConnections}\nStruck-out Excluded: ${v.summary.struckOutConnections}`
      );
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async (versionId: string) => {
    setBusyId(versionId);
    try {
      await api.post(`/workflows/versions/${versionId}/publish`, {});
      await loadData();
      Alert.alert('Published', 'Workflow version published and set active for this mill.');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleClarificationUpdate = async (itemId: string, status: 'CLIENT_CONFIRMED' | 'EXCLUDED') => {
    setBusyId(itemId);
    try {
      await api.patch(`/workflows/clarifications/${itemId}`, {
        status,
        clientResponse: responseNotes[itemId] || (status === 'EXCLUDED' ? 'Confirmed excluded by client' : 'Confirmed by client'),
      });
      await loadData();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ScrollView className="flex-1 bg-stone-50 p-5">
      <Text className="text-2xl font-displayExtraBold text-stone-900 mb-1">Workflow Administration</Text>
      <Text className="text-stone-500 font-sans text-xs mb-4">
        Version control, approval publishing & client clarification register
      </Text>

      <MillSelector />
      <ErrorBanner message={error} />

      <PrimaryButton
        label="Clone Active Workflow to New Draft"
        onPress={handleCloneDraft}
        loading={busyId === 'NEW_DRAFT'}
      />

      {loading ? (
        <View className="py-10 items-center">
          <ActivityIndicator size="large" color="#F59E0B" />
        </View>
      ) : (
        <>
          <Text className="text-xs font-sansBold text-stone-500 uppercase tracking-wider mt-6 mb-2">
            Workflow Versions ({versions.length})
          </Text>
          {versions.map((v) => (
            <View key={v._id} className="bg-white border border-stone-200 rounded-2xl p-4 mb-3 shadow-sm">
              <View className="flex-row justify-between items-center mb-1">
                <Text className="font-sansBold text-stone-900 text-base">Version {v.versionNumber}</Text>
                <View
                  className={`px-2.5 py-0.5 rounded-full ${
                    v.status === 'PUBLISHED'
                      ? 'bg-emerald-100'
                      : v.status === 'DRAFT'
                      ? 'bg-amber-100'
                      : 'bg-stone-100'
                  }`}
                >
                  <Text
                    className={`text-[10px] font-sansBold ${
                      v.status === 'PUBLISHED'
                        ? 'text-emerald-800'
                        : v.status === 'DRAFT'
                        ? 'text-amber-800'
                        : 'text-stone-600'
                    }`}
                  >
                    {v.status}
                  </Text>
                </View>
              </View>
              <Text className="text-stone-500 font-sans text-xs mb-3">{v.notes || 'No version notes'}</Text>
              <View className="flex-row space-x-2">
                <TouchableOpacity
                  onPress={() => handleValidate(v._id)}
                  disabled={busyId === v._id}
                  className="bg-stone-100 px-3 py-1.5 rounded-xl border border-stone-200 mr-2"
                >
                  <Text className="text-xs font-sansBold text-stone-700">Validate</Text>
                </TouchableOpacity>
                {v.status !== 'PUBLISHED' && v.status !== 'ARCHIVED' && (
                  <TouchableOpacity
                    onPress={() => handlePublish(v._id)}
                    disabled={busyId === v._id}
                    className="bg-emerald-600 px-3 py-1.5 rounded-xl"
                  >
                    <Text className="text-xs font-sansBold text-white">Approve & Publish</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))}

          <Text className="text-xs font-sansBold text-stone-500 uppercase tracking-wider mt-6 mb-2">
            Clarification Register ({clarifications.length})
          </Text>
          {clarifications.map((c) => (
            <View key={c._id} className="bg-white border border-stone-200 rounded-2xl p-4 mb-3 shadow-sm">
              <View className="flex-row justify-between items-center mb-1">
                <Text className="text-[11px] font-sansBold text-amber-700">{c.clientStepRef}</Text>
                <View className={`px-2 py-0.5 rounded-full ${c.status === 'OPEN' ? 'bg-red-100' : 'bg-stone-100'}`}>
                  <Text className={`text-[10px] font-sansBold ${c.status === 'OPEN' ? 'text-red-700' : 'text-stone-600'}`}>
                    {c.status}
                  </Text>
                </View>
              </View>
              <Text className="font-sansBold text-stone-900 text-sm mb-1">{c.title}</Text>
              <Text className="text-stone-600 font-sans text-xs mb-2">{c.description}</Text>

              {c.status === 'OPEN' ? (
                <View className="mt-2 pt-2 border-t border-stone-100">
                  <TextInput
                    placeholder="Record client confirmation note..."
                    value={responseNotes[c._id] || ''}
                    onChangeText={(txt) => setResponseNotes((p) => ({ ...p, [c._id]: txt }))}
                    className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-sans text-stone-800 mb-2"
                  />
                  <View className="flex-row">
                    <TouchableOpacity
                      onPress={() => handleClarificationUpdate(c._id, 'CLIENT_CONFIRMED')}
                      className="bg-emerald-600 px-3 py-1.5 rounded-xl mr-2"
                    >
                      <Text className="text-[11px] font-sansBold text-white">Mark Confirmed</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleClarificationUpdate(c._id, 'EXCLUDED')}
                      className="bg-stone-700 px-3 py-1.5 rounded-xl"
                    >
                      <Text className="text-[11px] font-sansBold text-white">Keep Excluded</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : c.clientResponse ? (
                <Text className="text-emerald-700 font-sans text-xs mt-1">Client Note: {c.clientResponse}</Text>
              ) : null}
            </View>
          ))}
          <View className="h-8" />
        </>
      )}
    </ScrollView>
  );
}
