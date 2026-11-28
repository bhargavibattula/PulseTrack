import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import MillSelector from '../../components/inputs/MillSelector';
import ErrorBanner from '../../components/feedback/ErrorBanner';
import { api, apiErrorMessage } from '../../services/api';
import { useMillStore } from '../../store/useMillStore';
import type { WorkflowConnectionItem, WorkflowNodeItem } from '../../types';

const MATERIAL_FILTERS = ['ALL', 'DALL', 'ADKAN', 'GHUND', 'WOOD', 'FATKA', 'SAVNO', 'REJECTION', 'RETURN'];

const CONNECTION_COLORS: Record<string, { bg: string; text: string; border: string; label: string }> = {
  REJECTION: { bg: '#FEE2E2', text: '#B91C1C', border: '#FCA5A5', label: 'Rejection' },
  RETURN: { bg: '#F3E8FF', text: '#7E22CE', border: '#D8B4FE', label: 'Return' },
  REPROCESSING: { bg: '#F3E8FF', text: '#7E22CE', border: '#D8B4FE', label: 'Reprocess' },
  MATERIAL_SEPARATION: { bg: '#FEF3C7', text: '#B45309', border: '#FCD34D', label: 'Separation' },
  FINAL_OUTPUT: { bg: '#D1FAE5', text: '#047857', border: '#6EE7B7', label: 'Final Output' },
  NORMAL_TRANSFER: { bg: '#E0F2FE', text: '#0369A1', border: '#7DD3FC', label: 'Transfer' },
  BRANCHING: { bg: '#E0F2FE', text: '#0369A1', border: '#7DD3FC', label: 'Branch' },
  MERGING: { bg: '#E0E7FF', text: '#4338CA', border: '#A5B4FC', label: 'Merge' },
};

const NODE_TYPE_COLORS: Record<string, string> = {
  INTAKE: '#059669',
  MACHINE: '#D97706',
  TROLLY: '#2563EB',
  PATTI: '#7C3AED',
  SORTEX: '#0891B2',
  POLISHER: '#15803D',
  RETURN_POINT: '#9333EA',
  REJECTION_POINT: '#DC2626',
  TANK: '#475569',
  STORAGE: '#78716C',
  MATERIAL_OUTPUT: '#047857',
  EQUIPMENT: '#78716C',
};

export default function WorkflowGraphScreen({ route, navigation }: any) {
  const selectedMillId = useMillStore((s) => s.selectedMillId);
  const [graph, setGraph] = useState<any>(null);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(route?.params?.highlightBatchId || null);
  const [highlightData, setHighlightData] = useState<{ nodeIds: string[]; connectionIds: string[] } | null>(null);

  const [materialFilter, setMaterialFilter] = useState<string>('ALL');
  const [collapsedClusters, setCollapsedClusters] = useState<Record<string, boolean>>({});
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [showUnverified, setShowUnverified] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadGraph = useCallback(async () => {
    if (!selectedMillId) return;
    try {
      const matParam = materialFilter !== 'ALL' ? `&materialClassification=${materialFilter}` : '';
      const [gRes, bRes] = await Promise.all([
        api.get(`/workflows/mill/${selectedMillId}/graph?includeInactive=true${matParam}`),
        api.get(`/batches?millId=${selectedMillId}`),
      ]);
      setGraph(gRes.data.data);
      setBatches(bRes.data.data || []);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedMillId, materialFilter]);

  useFocusEffect(
    useCallback(() => {
      loadGraph();
    }, [loadGraph])
  );

  const selectBatchHighlight = async (batchId: string | null) => {
    setSelectedBatchId(batchId);
    if (!batchId) {
      setHighlightData(null);
      return;
    }
    try {
      const res = await api.get(`/batches/${batchId}`);
      setHighlightData(res.data.data?.routeHighlight || null);
    } catch {
      setHighlightData(null);
    }
  };

  const nodes: WorkflowNodeItem[] = graph?.nodes || [];
  const connections: WorkflowConnectionItem[] = graph?.connections || [];

  const clusters = useMemo(() => {
    const set = new Set<string>();
    nodes.forEach((n) => set.add(n.clusterGroup || 'GENERAL'));
    return Array.from(set);
  }, [nodes]);

  const nodeMap = useMemo(() => {
    const map = new Map<string, WorkflowNodeItem>();
    nodes.forEach((n) => map.set(n._id, n));
    return map;
  }, [nodes]);

  const stageColumns = useMemo(() => {
    const visibleNodes = nodes.filter((n) => !collapsedClusters[n.clusterGroup || 'GENERAL']);
    const grouped = new Map<number, WorkflowNodeItem[]>();
    for (const n of visibleNodes) {
      const stage = n.stageOrder || 0;
      if (!grouped.has(stage)) grouped.set(stage, []);
      grouped.get(stage)!.push(n);
    }
    return Array.from(grouped.entries()).sort((a, b) => a[0] - b[0]);
  }, [nodes, collapsedClusters]);

  const outgoingByNode = useMemo(() => {
    const map = new Map<string, WorkflowConnectionItem[]>();
    for (const c of connections) {
      if (!showUnverified && c.verificationStatus !== 'VERIFIED') continue;
      const srcId = typeof c.sourceNode === 'string' ? c.sourceNode : c.sourceNode._id;
      if (!map.has(srcId)) map.set(srcId, []);
      map.get(srcId)!.push(c);
    }
    return map;
  }, [connections, showUnverified]);

  const cardWidth = Math.round(180 * zoomScale);

  return (
    <ScrollView
      className="flex-1 bg-stone-50"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadGraph(); }} />}
    >
      <View className="p-5 pt-10 bg-white border-b border-stone-200">
        <View className="flex-row justify-between items-center mb-2">
          <View>
            <Text className="text-2xl font-displayExtraBold text-stone-900">Production Workflow</Text>
            <Text className="text-stone-500 font-sans text-xs">
              {graph?.version ? `v${graph.version.versionNumber} (${graph.version.status})` : 'Database-driven directed workflow'}
            </Text>
          </View>
          <View className="flex-row items-center space-x-1">
            {[0.8, 1, 1.2].map((z) => (
              <TouchableOpacity
                key={z}
                onPress={() => setZoomScale(z)}
                className={`px-2.5 py-1 rounded-lg border ${zoomScale === z ? 'bg-amber-500 border-amber-500' : 'bg-stone-100 border-stone-200'}`}
              >
                <Text className={`text-[11px] font-sansBold ${zoomScale === z ? 'text-white' : 'text-stone-700'}`}>
                  {Math.round(z * 100)}%
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <MillSelector />

        {/* Material Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
          <View className="flex-row items-center">
            {MATERIAL_FILTERS.map((mf) => {
              const active = materialFilter === mf;
              return (
                <TouchableOpacity
                  key={mf}
                  onPress={() => setMaterialFilter(mf)}
                  className={`mr-1.5 px-3 py-1.5 rounded-full border ${
                    active ? 'bg-stone-900 border-stone-900' : 'bg-stone-100 border-stone-200'
                  }`}
                >
                  <Text className={`text-[11px] font-sansBold ${active ? 'text-white' : 'text-stone-600'}`}>{mf}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Batch Highlight Picker */}
        {batches.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
            <View className="flex-row items-center">
              <Text className="text-[10px] font-sansBold text-stone-400 mr-2 uppercase">Batch Trace:</Text>
              <TouchableOpacity
                onPress={() => selectBatchHighlight(null)}
                className={`mr-1.5 px-2.5 py-1 rounded-lg border ${!selectedBatchId ? 'bg-amber-100 border-amber-400' : 'bg-white border-stone-200'}`}
              >
                <Text className="text-[11px] font-sansBold text-stone-700">None</Text>
              </TouchableOpacity>
              {batches.slice(0, 8).map((b) => {
                const active = selectedBatchId === b._id;
                return (
                  <TouchableOpacity
                    key={b._id}
                    onPress={() => selectBatchHighlight(b._id)}
                    className={`mr-1.5 px-2.5 py-1 rounded-lg border ${active ? 'bg-amber-500 border-amber-500' : 'bg-white border-stone-200'}`}
                  >
                    <Text className={`text-[11px] font-sansBold ${active ? 'text-white' : 'text-stone-700'}`}>
                      {b.batchNumber}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        )}

        {/* Collapsible Cluster Toggles (useful for Desi Mill) */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={() => setShowUnverified((v) => !v)}
              className={`mr-2 px-2.5 py-1 rounded-lg border ${showUnverified ? 'bg-red-50 border-red-200' : 'bg-stone-100 border-stone-200'}`}
            >
              <Text className={`text-[10px] font-sansBold ${showUnverified ? 'text-red-700' : 'text-stone-500'}`}>
                {showUnverified ? 'Showing Unverified Routes' : 'Hiding Unverified'}
              </Text>
            </TouchableOpacity>
            {clusters.map((cl) => {
              const collapsed = !!collapsedClusters[cl];
              return (
                <TouchableOpacity
                  key={cl}
                  onPress={() => setCollapsedClusters((prev) => ({ ...prev, [cl]: !prev[cl] }))}
                  className={`mr-1.5 px-2.5 py-1 rounded-lg border flex-row items-center ${
                    collapsed ? 'bg-stone-200 border-stone-300' : 'bg-emerald-50 border-emerald-200'
                  }`}
                >
                  <Feather name={collapsed ? 'chevron-right' : 'chevron-down'} size={12} color={collapsed ? '#57534E' : '#047857'} />
                  <Text className={`ml-1 text-[10px] font-sansBold ${collapsed ? 'text-stone-600' : 'text-emerald-800'}`}>
                    {cl}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>

      <View className="p-4">
        <ErrorBanner message={error} />

        {/* Legend */}
        <View className="bg-white border border-stone-200 rounded-2xl p-3 mb-4 flex-row flex-wrap">
          {Object.entries(CONNECTION_COLORS).slice(0, 6).map(([k, style]) => (
            <View key={k} style={{ backgroundColor: style.bg, borderColor: style.border }} className="px-2 py-0.5 rounded-md border mr-1.5 mb-1.5">
              <Text style={{ color: style.text }} className="text-[10px] font-sansBold">{style.label}</Text>
            </View>
          ))}
          <View className="px-2 py-0.5 rounded-md border border-dashed border-red-400 bg-red-50 mr-1.5 mb-1.5">
            <Text className="text-[10px] font-sansBold text-red-700">Pending / Struck-out (Blocked)</Text>
          </View>
        </View>

        {loading ? (
          <View className="py-12 items-center">
            <ActivityIndicator size="large" color="#F59E0B" />
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View className="flex-row items-start pb-6">
              {stageColumns.map(([stageOrder, stageNodes]) => (
                <View key={stageOrder} style={{ width: cardWidth + 16 }} className="mr-2">
                  <View className="bg-stone-200/70 px-3 py-1 rounded-full mb-2.5 self-start">
                    <Text className="text-[10px] font-sansBold text-stone-700">STAGE {stageOrder + 1}</Text>
                  </View>

                  {stageNodes.map((node) => {
                    const outEdges = outgoingByNode.get(node._id) || [];
                    const isHighlighted = highlightData?.nodeIds?.includes(node._id);
                    const badgeColor = NODE_TYPE_COLORS[node.nodeType] || '#57534E';

                    return (
                      <TouchableOpacity
                        key={node._id}
                        onPress={() =>
                          navigation.navigate('NodeDetail', {
                            millId: selectedMillId,
                            nodeId: node._id,
                          })
                        }
                        style={{ width: cardWidth }}
                        className={`bg-white rounded-2xl p-3 mb-3 border shadow-sm ${
                          isHighlighted
                            ? 'border-amber-500 border-2 bg-amber-50/40'
                            : !node.isActive
                            ? 'border-dashed border-red-300 opacity-70'
                            : 'border-stone-200'
                        }`}
                      >
                        <View className="flex-row justify-between items-center mb-1">
                          <View style={{ backgroundColor: `${badgeColor}18` }} className="px-2 py-0.5 rounded-md">
                            <Text style={{ color: badgeColor }} className="text-[9px] font-sansBold">
                              {node.nodeType}
                            </Text>
                          </View>
                          {node.machineNumber && (
                            <Text className="text-[11px] font-displayBold text-stone-500">#{node.machineNumber}</Text>
                          )}
                        </View>

                        <Text className="font-sansBold text-stone-900 text-xs mb-1" numberOfLines={2}>
                          {node.label}
                        </Text>

                        <View className="flex-row justify-between items-center pt-1.5 border-t border-stone-100 mb-1.5">
                          <Text className="text-[10px] font-sansBold text-amber-700">
                            {(node.currentStockKg || 0).toLocaleString()} kg
                          </Text>
                          <Text className="text-[10px] font-sans text-stone-400">
                            {node.activeLotsCount || 0} lots
                          </Text>
                        </View>

                        {/* Outgoing Directed Arrows Summary */}
                        {outEdges.slice(0, 4).map((edge) => {
                          const destId = typeof edge.destinationNode === 'string' ? edge.destinationNode : edge.destinationNode._id;
                          const destNode = nodeMap.get(destId);
                          const isPending = edge.verificationStatus !== 'VERIFIED' || !edge.isActive;
                          const edgeStyle = CONNECTION_COLORS[edge.connectionType] || CONNECTION_COLORS.NORMAL_TRANSFER;
                          const edgeHighlighted = highlightData?.connectionIds?.includes(edge._id);

                          return (
                            <View
                              key={edge._id}
                              style={{
                                backgroundColor: isPending ? '#FEF2F2' : edgeStyle.bg,
                                borderColor: edgeHighlighted ? '#D97706' : isPending ? '#F87171' : edgeStyle.border,
                              }}
                              className={`px-2 py-1 rounded-lg border mb-1 flex-row items-center justify-between ${
                                isPending ? 'border-dashed' : ''
                              }`}
                            >
                              <Text
                                style={{ color: isPending ? '#991B1B' : edgeStyle.text }}
                                className="text-[10px] font-sansBold flex-1"
                                numberOfLines={1}
                              >
                                → {destNode?.machineNumber ? `#${destNode.machineNumber}` : destNode?.label || 'Dest'}
                                {edge.materialLabel ? ` (${edge.materialLabel})` : ''}
                              </Text>
                              {isPending && <Feather name="lock" size={10} color="#991B1B" />}
                            </View>
                          );
                        })}
                        {outEdges.length > 4 && (
                          <Text className="text-[9px] font-sansBold text-stone-400 text-center">
                            +{outEdges.length - 4} more routes (tap to inspect)
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
        )}

        {/* Open Clarifications Summary Banner */}
        {graph?.clarifications?.length > 0 && (
          <View className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mt-2 mb-6">
            <View className="flex-row items-center mb-1">
              <MaterialCommunityIcons name="alert-decagram-outline" size={18} color="#B45309" />
              <Text className="ml-2 font-sansBold text-amber-900 text-sm">
                Workflow Clarification Register ({graph.clarifications.filter((c: any) => c.status === 'OPEN').length} Open)
              </Text>
            </View>
            <Text className="text-amber-800 text-xs font-sans">
              Uncertain (?) and struck-out client routes are displayed as locked/dashed and cannot be selected in live production.
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
