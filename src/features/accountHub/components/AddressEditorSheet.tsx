import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { BottomSheet } from '@components/shared/BottomSheet';
import { Button } from '@components/ui/Button';
import { Icon } from '@components/ui/Icon';
import { Input } from '@components/ui/Input';
import { VemtapText } from '@components/ui/Text';
import { strings } from '@constants/strings';
import type { AddressInput, SavedAddress } from '@api/addressesApi';
import { colors } from '@theme/colors';

const copy = strings.accountScreens.addresses;

const PRESET_LABELS: string[] = [copy.labels.home, copy.labels.office];

export interface AddressEditorSheetProps {
  visible: boolean;
  initial?: SavedAddress | null;
  busy?: boolean;
  onClose: () => void;
  onSave: (input: AddressInput) => void;
}

export function AddressEditorSheet({
  visible,
  initial,
  busy,
  onClose,
  onSave,
}: AddressEditorSheetProps) {
  const [label, setLabel] = useState<string>(copy.labels.home);
  const [line, setLine] = useState('');
  const [area, setArea] = useState('');
  const [notes, setNotes] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setLabel(initial?.label ?? copy.labels.home);
    setLine(initial?.line ?? '');
    setArea(initial?.area ?? '');
    setNotes(initial?.notes ?? '');
    setIsDefault(initial?.isDefault ?? false);
    setError(null);
    // Copy is a stable object; re-seeding only when the sheet opens or the
    // edited address changes keeps typing from being reset by a parent render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initial?.id]);

  const custom = !PRESET_LABELS.includes(label);

  const submit = () => {
    if (!label.trim()) {
      setError(copy.nameRequired);
      return;
    }
    if (line.trim().length < 3) {
      setError(copy.lineRequired);
      return;
    }
    setError(null);
    onSave({
      label: label.trim(),
      line: line.trim(),
      ...(area.trim() ? { area: area.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      isDefault,
    });
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={initial ? copy.formEditTitle : copy.formAddTitle}
      titleVariant="headingXl"
      titleClassName="text-heading-xl text-text"
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-6 pb-6"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row flex-wrap gap-2">
          {[copy.labels.home, copy.labels.office, copy.labels.other].map(option => {
            const active = option === copy.labels.other ? custom : label === option;
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityLabel={option}
                accessibilityState={{ selected: active }}
                onPress={() => {
                  if (option === copy.labels.other) {
                    setLabel(custom ? label : '');
                  } else {
                    setLabel(option);
                  }
                }}
                className={`h-9 items-center justify-center rounded-full px-4 ${
                  active ? 'bg-primary' : 'bg-surface-container'
                }`}
              >
                <VemtapText
                  variant="labelSm"
                  className={`font-sans-semibold ${
                    active ? 'text-primary-foreground' : 'text-text-secondary'
                  }`}
                >
                  {option}
                </VemtapText>
              </Pressable>
            );
          })}
        </View>

        {custom ? (
          <Input
            label={copy.nameLabel}
            value={label}
            onChangeText={setLabel}
            maxLength={40}
            placeholder={copy.namePlaceholder}
            accessibilityLabel={copy.nameLabel}
          />
        ) : null}

        <Input
          label={copy.lineLabel}
          value={line}
          onChangeText={setLine}
          maxLength={200}
          placeholder={copy.linePlaceholder}
          accessibilityLabel={copy.lineLabel}
        />

        <Input
          label={copy.areaLabel}
          value={area}
          onChangeText={setArea}
          maxLength={120}
          placeholder={copy.areaPlaceholder}
          accessibilityLabel={copy.areaLabel}
        />

        <Input
          label={copy.notesLabel}
          value={notes}
          onChangeText={setNotes}
          maxLength={300}
          placeholder={copy.notesPlaceholder}
          accessibilityLabel={copy.notesLabel}
        />

        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={copy.defaultToggle}
          accessibilityState={{ checked: isDefault }}
          onPress={() => setIsDefault(value => !value)}
          className="flex-row items-center gap-2 py-1"
        >
          <Icon
            name={isDefault ? 'checkCircle' : 'radioButtonUnchecked'}
            size={22}
            color={isDefault ? colors.primary : colors.textTertiary}
          />
          <VemtapText variant="bodyMd">{copy.defaultToggle}</VemtapText>
        </Pressable>

        {error ? (
          <View className="flex-row items-center gap-1.5">
            <Icon name="info" size={16} color={colors.error} />
            <VemtapText variant="labelSm" tone="error">
              {error}
            </VemtapText>
          </View>
        ) : null}

        <View className="flex-row items-center justify-end gap-2">
          <Button
            label={copy.cancel}
            variant="ghost"
            size="sm"
            fullWidth={false}
            onPress={onClose}
          />
          <Button
            label={busy ? copy.saving : initial ? copy.saveChanges : copy.save}
            size="sm"
            fullWidth={false}
            loading={busy}
            disabled={busy}
            onPress={submit}
          />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}
