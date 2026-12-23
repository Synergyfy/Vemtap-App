import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  enterpriseApi,
  type EnterpriseEnquiryInput,
  type EnterpriseEnquiryResponse,
  type EnterprisePublicSettings,
} from '@api/enterpriseApi';
import { Button } from '@components/ui/Button';
import { Icon } from '@components/ui/Icon';
import { VemtapText } from '@components/ui/Text';
import { strings } from '@constants/strings';
import { useProfile } from '@features/profile/hooks/useProfile';
import {
  BusinessActionDock,
  BusinessScreenLayout,
} from '@features/business/components/BusinessPrimitives';
import { BusinessPanel } from '@features/business/components/BusinessOpsPrimitives';
import { colors } from '@theme/colors';
import { ApiError } from '@api/ApiError';
import { useBusinessNavigation } from '@navigation/useBusinessNavigation';

const copy = strings.enterpriseEnquiry;
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const pad = (value: number) => String(value).padStart(2, '0');
const dateValue = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

type FormValues = Record<string, string>;

export function EnterpriseEnquiryScreen() {
  const navigation = useBusinessNavigation();
  const settingsQuery = useQuery({
    queryKey: ['enterprise', 'public-settings'],
    queryFn: () => enterpriseApi.publicSettings(),
    staleTime: 60_000,
  });
  const profileQuery = useProfile();
  const submit = useMutation<EnterpriseEnquiryResponse, Error, EnterpriseEnquiryInput>({
    mutationFn: input => enterpriseApi.submitEnquiry(input),
  });
  const [values, setValues] = useState<FormValues>({});
  const [prefilled, setPrefilled] = useState(false);
  const [monthOffset, setMonthOffset] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const settings = settingsQuery.data;
  const calendar = settings?.calendar;
  const today = startOfDay(new Date());
  const maxDate = new Date(today);
  maxDate.setDate(maxDate.getDate() + (calendar?.bookingWindowDays ?? 30));
  const monthStart = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const daysInMonth = new Date(
    monthStart.getFullYear(),
    monthStart.getMonth() + 1,
    0,
  ).getDate();
  const slots = useMemo(() => {
    if (!calendar) return [];
    const output: string[] = [];
    const step = Math.max(15, calendar.slotMinutes);
    for (let hour = calendar.slotStartHour; hour < calendar.slotEndHour; hour += 1) {
      for (let minute = 0; minute < 60; minute += step) {
        output.push(`${pad(hour)}:${pad(minute)}`);
      }
    }
    return output;
  }, [calendar]);

  useEffect(() => {
    const profile = profileQuery.data;
    if (prefilled || !settings || !profile) return;
    setValues(current => ({
      ...current,
      fullName:
        current.fullName ||
        [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim(),
      phone: current.phone || profile.phone || '',
      email: current.email || profile.email || '',
    }));
    setPrefilled(true);
  }, [prefilled, profileQuery.data, settings]);

  const setValue = (key: string, value: string) =>
    setValues(current => ({ ...current, [key]: value }));

  async function submitForm() {
    if (!settings || submit.isPending) return;
    setFormError(null);
    if (!values.phone?.trim() && !values.email?.trim()) {
      setFormError(copy.contactRequired);
      return;
    }
    for (const field of settings.fields) {
      if (field.required && !values[field.key]?.trim()) {
        setFormError(copy.requiredField(field.label));
        return;
      }
    }
    if (calendar?.enabled && calendar.required && !values.preferredDate) {
      setFormError(copy.dateRequired);
      return;
    }

    try {
      const result = await submit.mutateAsync({
        fullName: values.fullName?.trim() || undefined,
        businessName: values.businessName?.trim() || undefined,
        phone: values.phone?.trim() || undefined,
        email: values.email?.trim() || undefined,
        description: values.description?.trim() || undefined,
        preferredDate: values.preferredDate || undefined,
        preferredTime: values.preferredTime || undefined,
        timezone: calendar?.timezone,
        source: 'mobile-business-billing',
      });
      setSuccessMessage(result.successMessage);
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : copy.submitFailed,
      );
    }
  }

  return (
    <BusinessScreenLayout
      header={{ title: copy.headerTitle, onBack: navigation.goBack }}
      contentContainerClassName="pb-8"
      footer={
        settings?.enabled && !successMessage ? (
          <BusinessActionDock>
            <Button
              label={copy.submit}
              loading={submit.isPending}
              disabled={submit.isPending}
              onPress={submitForm}
              leftIcon={<Icon name="send" size={18} color={colors.surface} />}
            />
          </BusinessActionDock>
        ) : undefined
      }
    >
      {settingsQuery.isPending ? (
        <View className="items-center py-12">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : settingsQuery.isError || !settings ? (
        <BusinessPanel title={copy.loadErrorTitle} icon="cloudOff">
          <VemtapText variant="bodyMd" tone="secondary">
            {copy.loadErrorBody}
          </VemtapText>
          <Button
            label={strings.common.retry}
            variant="secondary"
            onPress={() => settingsQuery.refetch()}
          />
        </BusinessPanel>
      ) : successMessage ? (
        <BusinessPanel title={copy.successTitle} icon="checkCircle">
          <VemtapText variant="bodyMd" tone="secondary">
            {successMessage}
          </VemtapText>
          {settings.contactEmail ? (
            <VemtapText variant="caption" tone="tertiary">
              {copy.emailContact(settings.contactEmail)}
            </VemtapText>
          ) : null}
          <Button label={copy.done} onPress={navigation.goBack} />
        </BusinessPanel>
      ) : !settings.enabled ? (
        <BusinessPanel title={copy.disabledTitle} icon="eventAvailable">
          <VemtapText variant="bodyMd" tone="secondary">
            {copy.disabledBody}
          </VemtapText>
          {settings.contactEmail ? (
            <VemtapText variant="caption" tone="tertiary">
              {copy.emailContact(settings.contactEmail)}
            </VemtapText>
          ) : null}
        </BusinessPanel>
      ) : (
        <>
          <BusinessPanel
            title={settings.formTitle || copy.defaultTitle}
            subtitle={settings.formDescription || copy.defaultDescription}
            icon="storefront"
          >
            {formError ? (
              <VemtapText variant="caption" className="text-error">
                {formError}
              </VemtapText>
            ) : null}
            {settings.fields.map(field => (
              <View key={field.key} className="gap-1">
                <VemtapText variant="labelSm" className="font-sans-semibold">
                  {`${field.label}${field.required ? ' *' : copy.optionalSuffix}`}
                </VemtapText>
                {field.type === 'datetime' ? (
                  <DatePicker
                    calendar={calendar}
                    selectedDate={values.preferredDate ?? ''}
                    selectedTime={values.preferredTime ?? ''}
                    onSelectDate={value => setValue('preferredDate', value)}
                    onSelectTime={value => setValue('preferredTime', value)}
                    monthOffset={monthOffset}
                    onMonthOffsetChange={setMonthOffset}
                    today={today}
                    maxDate={maxDate}
                    monthStart={monthStart}
                    daysInMonth={daysInMonth}
                    slots={slots}
                  />
                ) : (
                  <TextInput
                    accessibilityLabel={field.label}
                    value={values[field.key] ?? ''}
                    onChangeText={value => setValue(field.key, value)}
                    placeholder={field.hint}
                    keyboardType={
                      field.type === 'tel'
                        ? 'phone-pad'
                        : field.type === 'email'
                          ? 'email-address'
                          : 'default'
                    }
                    autoCapitalize={field.type === 'email' ? 'none' : 'sentences'}
                    multiline={field.type === 'textarea'}
                    maxLength={
                      field.key === 'description'
                        ? 2000
                        : field.key === 'fullName'
                          ? 120
                          : field.key === 'businessName' || field.key === 'email'
                            ? 160
                            : 30
                    }
                    className={`min-h-12 rounded-field border border-border bg-surface px-3 py-2 text-on-surface ${
                      field.type === 'textarea' ? 'min-h-24' : ''
                    }`}
                  />
                )}
              </View>
            ))}
            {calendar?.enabled &&
            !settings.fields.some(field => field.type === 'datetime') ? (
              <View className="gap-2">
                <VemtapText variant="labelSm" className="font-sans-semibold">
                  {copy.callDate}
                  {calendar.required ? ' *' : copy.optionalSuffix}
                </VemtapText>
                <DatePicker
                  calendar={calendar}
                  selectedDate={values.preferredDate ?? ''}
                  selectedTime={values.preferredTime ?? ''}
                  onSelectDate={value => setValue('preferredDate', value)}
                  onSelectTime={value => setValue('preferredTime', value)}
                  monthOffset={monthOffset}
                  onMonthOffsetChange={setMonthOffset}
                  today={today}
                  maxDate={maxDate}
                  monthStart={monthStart}
                  daysInMonth={daysInMonth}
                  slots={slots}
                />
              </View>
            ) : null}
          </BusinessPanel>
          {settings.contactPhone ? (
            <VemtapText variant="caption" tone="tertiary">
              {copy.phoneContact(settings.contactPhone)}
            </VemtapText>
          ) : null}
        </>
      )}
    </BusinessScreenLayout>
  );
}

function DatePicker({
  calendar,
  selectedDate,
  selectedTime,
  onSelectDate,
  onSelectTime,
  monthOffset,
  onMonthOffsetChange,
  today,
  maxDate,
  monthStart,
  daysInMonth,
  slots,
}: {
  calendar: EnterprisePublicSettings['calendar'] | undefined;
  selectedDate: string;
  selectedTime: string;
  onSelectDate: (value: string) => void;
  onSelectTime: (value: string) => void;
  monthOffset: number;
  onMonthOffsetChange: (value: number) => void;
  today: Date;
  maxDate: Date;
  monthStart: Date;
  daysInMonth: number;
  slots: string[];
}) {
  const leadingBlanks = monthStart.getDay();
  const nextMonthStart = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);
  const canGoForward = nextMonthStart <= maxDate;

  return (
    <View className="gap-3 rounded-field bg-surface-subtle p-3">
      <View className="flex-row items-center justify-between">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.previousMonth}
          disabled={monthOffset === 0}
          onPress={() => onMonthOffsetChange(Math.max(0, monthOffset - 1))}
          className="h-9 w-9 items-center justify-center rounded-full bg-surface"
        >
          <Icon name="back" size={18} color={colors.text} />
        </Pressable>
        <VemtapText variant="labelMd" className="font-sans-semibold">
          {monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </VemtapText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.nextMonth}
          disabled={!canGoForward}
          onPress={() => onMonthOffsetChange(monthOffset + 1)}
          className="h-9 w-9 items-center justify-center rounded-full bg-surface"
        >
          <Icon name="forward" size={18} color={colors.text} />
        </Pressable>
      </View>
      <View className="flex-row flex-wrap">
        {WEEKDAYS.map(day => (
          <View key={day} className="w-[14.28%] items-center py-1">
            <VemtapText variant="micro" tone="tertiary">
              {day}
            </VemtapText>
          </View>
        ))}
        {Array.from({ length: leadingBlanks }, (_, index) => (
          <View key={`blank-${index}`} className="w-[14.28%] py-1" />
        ))}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const date = new Date(
            monthStart.getFullYear(),
            monthStart.getMonth(),
            index + 1,
          );
          const value = dateValue(date);
          const enabled =
            date >= today &&
            date <= maxDate &&
            (calendar?.allowedWeekdays.includes(date.getDay()) ?? true);
          const selected = value === selectedDate;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityLabel={value}
              accessibilityState={{ selected, disabled: !enabled }}
              disabled={!enabled}
              onPress={() => {
                onSelectDate(selected ? '' : value);
                if (selected) onSelectTime('');
              }}
              className={`w-[14.28%] items-center py-1 ${
                selected ? 'rounded-full bg-primary' : ''
              } ${enabled ? '' : 'opacity-30'}`}
            >
              <VemtapText
                variant="caption"
                className={selected ? 'font-sans-semibold text-surface' : ''}
              >
                {index + 1}
              </VemtapText>
            </Pressable>
          );
        })}
      </View>
      {selectedDate ? (
        <View className="gap-2">
          <VemtapText variant="caption" tone="secondary">
            {copy.chooseTime}
            {calendar?.timezone ? ` · ${calendar.timezone}` : ''}
          </VemtapText>
          <View className="flex-row flex-wrap gap-2">
            {slots.map(slot => {
              const selected = slot === selectedTime;
              return (
                <Pressable
                  key={slot}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => onSelectTime(selected ? '' : slot)}
                  className={`rounded-full px-3 py-2 ${
                    selected ? 'bg-primary' : 'bg-surface'
                  }`}
                >
                  <VemtapText
                    variant="caption"
                    className={selected ? 'font-sans-semibold text-surface' : ''}
                  >
                    {slot}
                  </VemtapText>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}
