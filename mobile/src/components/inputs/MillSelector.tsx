import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMillStore } from '../../store/useMillStore';
import { useAuthStore } from '../../store/useAuthStore';

interface MillSelectorProps {
  onSelectMill?: (millId: string) => void;
}

export default function MillSelector({ onSelectMill }: MillSelectorProps) {
  const { mills, selectedMillId, setSelectedMillId, loadMills } = useMillStore();
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    if (mills.length === 0) {
      const unitId = typeof user?.unit === 'string' ? user.unit : user?.unit?._id;
      loadMills(unitId).catch(() => {});
    }
  }, [mills.length, loadMills, user]);

  if (mills.length === 0) return null;

  return (
    <View className="mb-3">
      <Text className="text-[10px] font-sansBold text-stone-400 uppercase tracking-wider mb-1.5">
        Active Mill
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row items-center">
          {mills.map((mill) => {
            const active = mill._id === selectedMillId;
            return (
              <TouchableOpacity
                key={mill._id}
                onPress={() => {
                  setSelectedMillId(mill._id);
                  if (onSelectMill) onSelectMill(mill._id);
                }}
                className={`mr-2 px-3.5 py-2 rounded-xl border flex-row items-center ${
                  active ? 'bg-amber-500 border-amber-500' : 'bg-white border-stone-200'
                }`}
              >
                <MaterialCommunityIcons
                  name="factory"
                  size={14}
                  color={active ? '#FFFFFF' : '#78716C'}
                />
                <Text
                  className={`ml-1.5 text-xs font-sansBold ${
                    active ? 'text-white' : 'text-stone-700'
                  }`}
                >
                  {mill.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
