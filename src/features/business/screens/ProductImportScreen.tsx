import React, { useEffect, useMemo, useState } from 'react';
import { File } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import { Pressable, TextInput, View } from 'react-native';
import { cssInterop } from 'nativewind';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@api/ApiError';
import {
  aiProductToolsApi,
  type ImportExtractionSuggestion,
} from '@api/aiProductToolsApi';
import { catalogueImportApi } from '@api/catalogueImportApi';
import { BottomSheet } from '@components/shared/BottomSheet';
import { Button } from '@components/ui/Button';
import { Icon } from '@components/ui/Icon';
import { VemtapText } from '@components/ui/Text';
import { strings } from '@constants/strings';
import {
  BusinessActionDock,
  BusinessScreenLayout,
} from '@features/business/components/BusinessPrimitives';
import { useActiveBranch } from '@features/business/hooks/useActiveBranch';
import {
  createCustomFieldKey,
  createInitialProductImportMapping,
  applyProductImportAiSuggestion,
  normalizeImportHeader,
  parseProductImportFile,
  prepareProductImportRows,
  PRODUCT_IMPORT_LIMITS,
  type PreparedProductImportRow,
  type ProductImportIssueCode,
  type ProductImportTarget,
  type SavedProductImportMapping,
} from '@features/business/utils/productImport';
import { useBusinessNavigation } from '@navigation/useBusinessNavigation';
import { colors } from '@theme/colors';

cssInterop(View, { className: 'style' });
cssInterop(Pressable, { className: 'style' });

type ImportStage = 'file' | 'mapping' | 'review' | 'result';
type MappingChoice = ProductImportTarget | 'createCustomField';

const copy = strings.productImport;
const BATCH_SIZE = 100;
const MAPPING_CHOICES: MappingChoice[] = [
  'name',
  'price',
  'salePrice',
  'description',
  'shortDescription',
  'sku',
  'barcode',
  'category',
  'stock',
  'suppliedQuantity',
  'createCustomField',
  'ignore',
];

interface ImportFailure {
  rowNumber: number;
  message: string;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.message) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function getFileErrorMessage(error: unknown): string {
  const reason = error instanceof Error ? error.message : '';
  if (reason === 'file-too-large') return copy.fileTooLarge;
  if (reason === 'unsupported-file') return copy.unsupportedFile;
  if (reason === 'too-many-rows') return copy.tooManyRows;
  if (reason === 'too-many-columns') return copy.tooManyColumns;
  if (
    reason === 'no-data-rows' ||
    reason === 'no-columns' ||
    reason === 'empty-workbook'
  ) {
    return copy.noData;
  }
  return copy.parseFailed;
}

function mappingTargetLabel(target: ProductImportTarget): string {
  if (target.startsWith('custom:')) return copy.targetCustom;
  switch (target) {
    case 'name':
      return copy.targetName;
    case 'price':
      return copy.targetPrice;
    case 'salePrice':
      return copy.targetSalePrice;
    case 'description':
      return copy.targetDescription;
    case 'shortDescription':
      return copy.targetShortDescription;
    case 'sku':
      return copy.targetSku;
    case 'barcode':
      return copy.targetBarcode;
    case 'category':
      return copy.targetCategory;
    case 'stock':
      return copy.targetStock;
    case 'suppliedQuantity':
      return copy.targetSuppliedQuantity;
    default:
      return copy.targetIgnore;
  }
}

function choiceLabel(choice: MappingChoice): string {
  return choice === 'createCustomField' ? copy.targetCustom : mappingTargetLabel(choice);
}

function issueLabel(issue: ProductImportIssueCode): string {
  switch (issue) {
    case 'missingName':
      return copy.missingName;
    case 'invalidPrice':
      return copy.invalidPrice;
    case 'invalidStock':
      return copy.invalidStock;
    case 'invalidSuppliedQuantity':
      return copy.invalidSuppliedQuantity;
    case 'duplicateSku':
      return copy.duplicateSku;
    case 'duplicateBarcode':
      return copy.duplicateBarcode;
  }
}

function customFieldKeyForColumn(
  header: string,
  columnIndex: number,
  mapping: ProductImportTarget[],
  activeColumn: number,
): string {
  const baseKey = createCustomFieldKey(header, columnIndex);
  const usedKeys = new Set(
    mapping.flatMap((target, index) =>
      index !== activeColumn && target.startsWith('custom:')
        ? [target.slice('custom:'.length)]
        : [],
    ),
  );
  if (!usedKeys.has(baseKey)) return baseKey;

  let suffix = 2;
  let key = `${baseKey.slice(0, 72)}-${suffix}`;
  while (usedKeys.has(key)) {
    suffix += 1;
    key = `${baseKey.slice(0, 72)}-${suffix}`;
  }
  return key;
}

export function ProductImportScreen() {
  const navigation = useBusinessNavigation();
  const queryClient = useQueryClient();
  const { activeBranchId, branches } = useActiveBranch();
  const [stage, setStage] = useState<ImportStage>('file');
  const [fileName, setFileName] = useState<string | null>(null);
  const [sheet, setSheet] = useState<ReturnType<typeof parseProductImportFile> | null>(
    null,
  );
  const [mapping, setMapping] = useState<ProductImportTarget[]>([]);
  const [savedMappings, setSavedMappings] = useState<SavedProductImportMapping[]>([]);
  const [mappingLoadError, setMappingLoadError] = useState(false);
  const [mappingsLoaded, setMappingsLoaded] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [activeColumn, setActiveColumn] = useState<number | null>(null);
  const [createdCount, setCreatedCount] = useState(0);
  const [failedRows, setFailedRows] = useState<ImportFailure[]>([]);
  const [uncertainRows, setUncertainRows] = useState<number[]>([]);
  const [mappingSaveWarning, setMappingSaveWarning] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [catalogueRefreshWarning, setCatalogueRefreshWarning] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [aiNextStart, setAiNextStart] = useState(0);
  const [aiSuggestions, setAiSuggestions] = useState<ImportExtractionSuggestion[]>([]);
  const [aiDrafts, setAiDrafts] = useState<Record<string, ImportExtractionSuggestion>>(
    {},
  );
  const [aiOverrides, setAiOverrides] = useState<
    Record<number, { name: string; description: string }>
  >({});

  useEffect(() => {
    let active = true;
    catalogueImportApi
      .listMappings()
      .then(rows => {
        if (active) setSavedMappings(rows);
      })
      .catch(() => {
        if (active) setMappingLoadError(true);
      })
      .finally(() => {
        if (active) setMappingsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const preparedRows = useMemo(
    () => (sheet ? prepareProductImportRows(sheet, mapping) : []),
    [mapping, sheet],
  );
  const reviewedRows = useMemo(
    () =>
      preparedRows.map(row => {
        const override = aiOverrides[row.rowNumber];
        return override
          ? applyProductImportAiSuggestion(row, {
              rowNumber: row.rowNumber,
              ...override,
            })
          : row;
      }),
    [aiOverrides, preparedRows],
  );
  const validRows = reviewedRows.filter(row => row.issues.length === 0);
  const invalidRows = reviewedRows.filter(row => row.issues.length > 0);
  const aiBatch = sheet?.rows.slice(aiNextStart, aiNextStart + 25) ?? [];
  const activeHeader = activeColumn !== null ? (sheet?.headers[activeColumn] ?? '') : '';
  const activeBranchName =
    branches.find(branch => branch.id === activeBranchId)?.name ??
    copy.activeBranchFallback;
  const step =
    stage === 'file' ? 1 : stage === 'mapping' ? 2 : stage === 'review' ? 3 : 4;
  const columnKeys = useMemo(() => {
    if (!sheet) return [];
    const occurrences = new Map<string, number>();
    return sheet.headers.map(header => {
      const base = normalizeImportHeader(header) || 'column';
      const occurrence = (occurrences.get(base) ?? 0) + 1;
      occurrences.set(base, occurrence);
      return `${base}-${occurrence}`;
    });
  }, [sheet]);

  function onBack() {
    if (stage === 'mapping') {
      setStage('file');
    } else if (stage === 'review') {
      setStage('mapping');
    } else {
      navigation.goBack();
    }
  }

  async function pickFile() {
    setFileError(null);
    setIsPicking(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'text/csv',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      if (!asset) {
        setFileError(copy.parseFailed);
        return;
      }
      if (asset.size !== undefined && asset.size > PRODUCT_IMPORT_LIMITS.fileBytes) {
        setFileError(copy.fileTooLarge);
        return;
      }

      const bytes = await new File(asset.uri).bytes();
      const parsed = parseProductImportFile(bytes, asset.name);
      setFileName(asset.name);
      setSheet(parsed);
      setMapping(createInitialProductImportMapping(parsed.headers, savedMappings));
      setAiNextStart(0);
      setAiSuggestions([]);
      setAiDrafts({});
      setAiOverrides({});
      setAiError(null);
      setAiMessage(null);
      setStage('mapping');
    } catch (error) {
      setFileError(getFileErrorMessage(error));
    } finally {
      setIsPicking(false);
    }
  }

  async function generateImportSuggestions() {
    if (!sheet || !aiBatch.length || aiLoading || aiSuggestions.length) return;
    setAiLoading(true);
    setAiError(null);
    setAiMessage(null);
    const requestRows = aiBatch.map(({ rowNumber, values }) => {
      const extra: Record<string, string> = {};
      let name = '';
      let description = '';
      values.forEach((value, index) => {
        const cell = value.trim();
        if (!cell) return;
        const target = mapping[index] ?? 'ignore';
        if (target === 'name') name = cell;
        if (target === 'description' || target === 'shortDescription') {
          description = description ? `${description}\n${cell}` : cell;
        }
        extra[sheet.headers[index]] = cell;
      });
      return {
        rowId: String(rowNumber),
        name: name.slice(0, 300),
        description: description.slice(0, 1000),
        extra,
      };
    });

    try {
      const response = await aiProductToolsApi.extractImportDetails(requestRows);
      if (!response.available) {
        setAiMessage(response.reason || copy.aiUnavailable);
        return;
      }
      const drafts = Object.fromEntries(response.items.map(item => [item.rowId, item]));
      setAiDrafts(drafts);
      setAiSuggestions(response.items);
      setAiNextStart(current => current + aiBatch.length);
      setAiMessage(response.items.length ? null : copy.aiNoSuggestions);
    } catch (error) {
      setAiError(getErrorMessage(error, copy.aiUnavailable));
    } finally {
      setAiLoading(false);
    }
  }

  function updateAiDraft(rowId: string, field: 'name' | 'description', value: string) {
    setAiDrafts(current => ({
      ...current,
      [rowId]: { ...current[rowId], [field]: value },
    }));
  }

  function applyAiSuggestion(rowId: string) {
    const suggestion = aiDrafts[rowId];
    const rowNumber = Number(rowId);
    if (!suggestion || !Number.isInteger(rowNumber) || !suggestion.name.trim()) {
      return;
    }
    setAiOverrides(current => ({
      ...current,
      [rowNumber]: {
        name: suggestion.name,
        description: suggestion.description,
      },
    }));
    setAiSuggestions(current => current.filter(item => item.rowId !== rowId));
    setAiDrafts(current => {
      const next = { ...current };
      delete next[rowId];
      return next;
    });
    setAiMessage(copy.aiApplied);
  }

  function rejectAiSuggestion(rowId: string) {
    setAiSuggestions(current => current.filter(item => item.rowId !== rowId));
    setAiDrafts(current => {
      const next = { ...current };
      delete next[rowId];
      return next;
    });
    setAiMessage(copy.aiRejected);
  }

  function chooseMapping(choice: MappingChoice) {
    if (activeColumn === null || !sheet) return;
    const nextTarget: ProductImportTarget =
      choice === 'createCustomField'
        ? `custom:${customFieldKeyForColumn(
            activeHeader,
            activeColumn,
            mapping,
            activeColumn,
          )}`
        : choice;

    setMapping(current => {
      const next = [...current];
      if (nextTarget !== 'ignore' && !nextTarget.startsWith('custom:')) {
        next.forEach((target, index) => {
          if (index !== activeColumn && target === nextTarget) next[index] = 'ignore';
        });
      }
      next[activeColumn] = nextTarget;
      return next;
    });
    setActiveColumn(null);
  }

  function getCustomFields() {
    if (!sheet) return [];
    const fields = new Map<string, { name: string; key: string }>();
    mapping.forEach((target, index) => {
      if (!target.startsWith('custom:')) return;
      const key = target.slice('custom:'.length);
      const name = sheet.headers[index].trim().slice(0, 80);
      if (key && name) fields.set(key, { name, key });
    });
    return [...fields.values()];
  }

  async function importProducts() {
    if (!sheet || !validRows.length) return;
    setIsImporting(true);
    setFailedRows([]);
    setUncertainRows([]);
    setMappingSaveWarning(false);
    setRequestError(null);
    setCatalogueRefreshWarning(false);

    let confirmedCreated = 0;
    const confirmedFailures: ImportFailure[] = [];
    const unconfirmed: number[] = [];
    let completed = true;
    const customFields = getCustomFields();

    for (let start = 0; start < validRows.length; start += BATCH_SIZE) {
      const batch = validRows.slice(start, start + BATCH_SIZE);
      try {
        // Sequential batches make the unconfirmed suffix precise on failure.
        // eslint-disable-next-line no-await-in-loop
        const response = await catalogueImportApi.bulkImport({
          ...(activeBranchId ? { branchId: activeBranchId } : {}),
          items: batch.map(row => row.item),
          customFields,
        });
        confirmedCreated += response.created;
        response.results.forEach(result => {
          if (result.success) return;
          const batchRow = batch[result.row - 2];
          confirmedFailures.push({
            rowNumber: batchRow?.rowNumber ?? result.row,
            message: result.error ?? copy.requestFailed,
          });
        });
      } catch (error) {
        completed = false;
        setRequestError(getErrorMessage(error, copy.requestFailed));
        unconfirmed.push(...validRows.slice(start).map(row => row.rowNumber));
        break;
      }
    }

    if (completed) {
      const mappingsToSave = sheet.headers.flatMap((header, index) => {
        const target = mapping[index];
        return target &&
          target !== 'ignore' &&
          target !== 'shortDescription' &&
          target !== 'suppliedQuantity'
          ? [{ header, target }]
          : [];
      });
      if (mappingsToSave.length) {
        try {
          await catalogueImportApi.saveMappings(mappingsToSave);
        } catch {
          setMappingSaveWarning(true);
        }
      }
    }

    if (confirmedCreated) {
      try {
        await queryClient.invalidateQueries({ queryKey: ['catalogue', 'business'] });
      } catch {
        setCatalogueRefreshWarning(true);
      }
    }

    setCreatedCount(confirmedCreated);
    setFailedRows(confirmedFailures);
    setUncertainRows(unconfirmed);
    setIsImporting(false);
    setStage('result');
  }

  function startOver() {
    setStage('file');
    setFileName(null);
    setSheet(null);
    setMapping([]);
    setFileError(null);
    setCreatedCount(0);
    setFailedRows([]);
    setUncertainRows([]);
    setMappingSaveWarning(false);
    setRequestError(null);
    setCatalogueRefreshWarning(false);
    setAiLoading(false);
    setAiError(null);
    setAiMessage(null);
    setAiNextStart(0);
    setAiSuggestions([]);
    setAiDrafts({});
    setAiOverrides({});
  }

  const footer =
    stage === 'result' ? null : (
      <BusinessActionDock>
        {stage === 'file' ? (
          <Button
            label={copy.chooseFile}
            loading={isPicking}
            disabled={!mappingsLoaded}
            onPress={pickFile}
            leftIcon={<Icon name="fileDocument" size={18} color={colors.surface} />}
          />
        ) : stage === 'mapping' ? (
          <Button
            label={copy.review}
            disabled={!mapping.includes('name')}
            onPress={() => setStage('review')}
            rightIcon={<Icon name="arrowForward" size={18} color={colors.surface} />}
          />
        ) : (
          <Button
            label={copy.importButton(validRows.length)}
            loading={isImporting}
            disabled={!validRows.length}
            onPress={importProducts}
            leftIcon={<Icon name="checkCircle" size={18} color={colors.surface} />}
          />
        )}
      </BusinessActionDock>
    );

  return (
    <>
      <BusinessScreenLayout
        header={{
          title: copy.title,
          onBack,
          centerTitle: false,
          titleVariant: 'headingSm',
          stepBadge: copy.stepLabel(step),
        }}
        footer={footer}
        contentContainerClassName="gap-4"
      >
        {stage === 'file' ? (
          <View className="gap-4">
            <View className="gap-2">
              <VemtapText variant="headingMd" className="font-sans-bold">
                {copy.intro}
              </VemtapText>
              <VemtapText variant="bodyMd" tone="secondary">
                {copy.formats}
              </VemtapText>
              <VemtapText variant="caption" tone="tertiary">
                {copy.limits}
              </VemtapText>
              <VemtapText variant="caption" tone="tertiary">
                {copy.importBranch(activeBranchName)}
              </VemtapText>
            </View>

            <Pressable
              accessibilityRole="button"
              className="min-h-48 items-center justify-center gap-3 rounded-card border border-dashed border-border-active bg-surface p-6"
              disabled={!mappingsLoaded || isPicking}
              onPress={pickFile}
            >
              <Icon name="fileDocument" size={34} color={colors.primary} />
              <VemtapText variant="labelMd" className="font-sans-semibold text-primary">
                {fileName ?? copy.chooseFile}
              </VemtapText>
              <VemtapText variant="caption" tone="tertiary" className="text-center">
                {mappingsLoaded ? copy.formats : strings.common.loading}
              </VemtapText>
            </Pressable>

            {mappingLoadError ? (
              <Notice text={copy.mappingLoadError} tone="warning" />
            ) : null}
            {fileError ? <Notice text={fileError} tone="error" /> : null}
          </View>
        ) : null}

        {stage === 'mapping' && sheet ? (
          <View className="gap-4">
            <View className="gap-1">
              <VemtapText variant="headingMd" className="font-sans-bold">
                {copy.mappingTitle}
              </VemtapText>
              <VemtapText variant="bodyMd" tone="secondary">
                {copy.mappingBody}
              </VemtapText>
            </View>
            {mappingLoadError ? (
              <Notice text={copy.mappingLoadError} tone="warning" />
            ) : null}
            <View className="gap-2">
              {sheet.headers.map((header, index) => (
                <View
                  key={columnKeys[index]}
                  className="gap-2 rounded-card bg-surface p-3"
                >
                  <VemtapText variant="labelSm" className="font-sans-semibold">
                    {header}
                  </VemtapText>
                  {sheet.rows[0]?.values[index] ? (
                    <VemtapText variant="caption" tone="tertiary" numberOfLines={1}>
                      {sheet.rows[0].values[index]}
                    </VemtapText>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    className="min-h-11 flex-row items-center justify-between rounded-field border border-border bg-surface px-3"
                    onPress={() => setActiveColumn(index)}
                  >
                    <VemtapText variant="labelSm" className="text-primary">
                      {mappingTargetLabel(mapping[index] ?? 'ignore')}
                    </VemtapText>
                    <Icon name="expandMore" size={18} color={colors.textSecondary} />
                  </Pressable>
                </View>
              ))}
            </View>
            {!mapping.includes('name') ? (
              <Notice text={copy.nameMappingRequired} tone="warning" />
            ) : null}
          </View>
        ) : null}

        {stage === 'review' && sheet ? (
          <View className="gap-4">
            <View className="gap-1">
              <VemtapText variant="headingMd" className="font-sans-bold">
                {copy.reviewTitle}
              </VemtapText>
              <VemtapText variant="bodyMd" tone="secondary">
                {copy.reviewBody(validRows.length, invalidRows.length)}
              </VemtapText>
            </View>
            <View className="gap-2 rounded-card border border-border bg-surface p-4">
              <VemtapText variant="labelMd" className="font-sans-semibold">
                {copy.aiTitle}
              </VemtapText>
              <VemtapText variant="caption" tone="secondary">
                {copy.aiBody}
              </VemtapText>
              {aiBatch.length ? (
                <Button
                  label={aiLoading ? copy.aiGenerating : copy.aiGenerate}
                  variant="secondary"
                  loading={aiLoading}
                  disabled={aiLoading || aiSuggestions.length > 0}
                  onPress={generateImportSuggestions}
                  leftIcon={<Icon name="autoAwesome" size={17} color={colors.primary} />}
                />
              ) : null}
              {aiNextStart < (sheet.rows.length ?? 0) ? (
                <VemtapText variant="micro" tone="tertiary">
                  {copy.aiMoreRows(sheet.rows.length - aiNextStart)}
                </VemtapText>
              ) : null}
              {aiError ? <Notice text={aiError} tone="error" /> : null}
              {aiMessage ? <Notice text={aiMessage} tone="warning" /> : null}
            </View>
            {aiSuggestions.map(suggestion => {
              const draft = aiDrafts[suggestion.rowId] ?? suggestion;
              const rowNumber = Number(suggestion.rowId);
              return (
                <View
                  key={suggestion.rowId}
                  className="gap-2 rounded-card border border-border-active bg-surface p-4"
                >
                  <VemtapText variant="labelMd" className="font-sans-semibold">
                    {copy.aiSuggestionTitle(rowNumber)}
                  </VemtapText>
                  <VemtapText variant="caption" tone="secondary">
                    {copy.aiNameLabel}
                  </VemtapText>
                  <TextInput
                    accessibilityLabel={copy.aiNameLabel}
                    value={draft.name}
                    onChangeText={value => updateAiDraft(suggestion.rowId, 'name', value)}
                    maxLength={300}
                    className="min-h-11 rounded-field border border-border bg-surface px-3 text-on-surface"
                  />
                  <VemtapText variant="caption" tone="secondary">
                    {copy.aiDescriptionLabel}
                  </VemtapText>
                  <TextInput
                    accessibilityLabel={copy.aiDescriptionLabel}
                    value={draft.description}
                    onChangeText={value =>
                      updateAiDraft(suggestion.rowId, 'description', value)
                    }
                    multiline
                    maxLength={600}
                    className="min-h-20 rounded-field border border-border bg-surface px-3 py-2 text-on-surface"
                  />
                  <Button
                    label={copy.aiApply}
                    disabled={!draft.name.trim()}
                    onPress={() => applyAiSuggestion(suggestion.rowId)}
                  />
                  <Button
                    label={copy.aiReject}
                    variant="outline"
                    onPress={() => rejectAiSuggestion(suggestion.rowId)}
                  />
                </View>
              );
            })}
            {invalidRows.length ? (
              <View className="gap-2 rounded-card border border-error bg-surface p-4">
                <VemtapText variant="labelMd" className="font-sans-semibold text-error">
                  {copy.issuesTitle}
                </VemtapText>
                {invalidRows.slice(0, 8).map(row => (
                  <VemtapText key={row.rowNumber} variant="caption" tone="secondary">
                    {copy.rowFailure(row.rowNumber, issueLabel(row.issues[0]))}
                  </VemtapText>
                ))}
                {invalidRows.length > 8 ? (
                  <VemtapText variant="caption" tone="tertiary">
                    {copy.noValidRows}
                  </VemtapText>
                ) : null}
              </View>
            ) : null}
            {!validRows.length ? <Notice text={copy.noValidRows} tone="warning" /> : null}
            <View className="gap-2">
              <VemtapText variant="labelMd" className="font-sans-semibold">
                {copy.previewTitle}
              </VemtapText>
              {reviewedRows.slice(0, 5).map(row => (
                <ProductPreview key={row.rowNumber} row={row} issueLabel={issueLabel} />
              ))}
            </View>
          </View>
        ) : null}

        {stage === 'result' ? (
          <View className="gap-4">
            <View className="items-center gap-2 rounded-card bg-surface p-6">
              <Icon
                name={createdCount ? 'checkCircle' : 'info'}
                size={36}
                color={createdCount ? colors.success : colors.textSecondary}
              />
              <VemtapText variant="headingMd" className="text-center font-sans-bold">
                {copy.resultTitle}
              </VemtapText>
              <VemtapText variant="bodyMd" tone="secondary" className="text-center">
                {copy.importedCount(createdCount)}
              </VemtapText>
              {failedRows.length ? (
                <VemtapText variant="bodyMd" tone="secondary" className="text-center">
                  {copy.failedCount(failedRows.length)}
                </VemtapText>
              ) : null}
              {uncertainRows.length ? (
                <VemtapText variant="caption" tone="tertiary" className="text-center">
                  {copy.uncertainCount(uncertainRows.length)}
                </VemtapText>
              ) : null}
            </View>
            {mappingSaveWarning ? (
              <Notice text={copy.mappingSaveWarning} tone="warning" />
            ) : null}
            {catalogueRefreshWarning ? (
              <Notice text={copy.catalogueRefreshWarning} tone="warning" />
            ) : null}
            {requestError ? <Notice text={requestError} tone="error" /> : null}
            {failedRows.slice(0, 12).map(failure => (
              <Notice
                key={`${failure.rowNumber}-${failure.message}`}
                text={copy.rowFailure(failure.rowNumber, failure.message)}
                tone="error"
              />
            ))}
            <Button label={copy.startOver} variant="secondary" onPress={startOver} />
            <Button label={copy.done} onPress={navigation.goBack} />
          </View>
        ) : null}
      </BusinessScreenLayout>

      <BottomSheet
        visible={activeColumn !== null}
        onClose={() => setActiveColumn(null)}
        title={copy.mappingTarget}
      >
        <View className="gap-1 px-6 pb-4">
          {MAPPING_CHOICES.map(choice => (
            <Pressable
              key={choice}
              accessibilityRole="button"
              className="min-h-12 flex-row items-center justify-between rounded-field px-3 active:bg-surface-container-low"
              onPress={() => chooseMapping(choice)}
            >
              <VemtapText variant="labelMd">{choiceLabel(choice)}</VemtapText>
              {choice !== 'createCustomField' &&
              choice !== 'ignore' &&
              mapping[activeColumn ?? -1] === choice ? (
                <Icon name="check" size={18} color={colors.primary} />
              ) : null}
            </Pressable>
          ))}
        </View>
      </BottomSheet>
    </>
  );
}

function Notice({ text, tone }: { text: string; tone: 'warning' | 'error' }) {
  return (
    <View
      className={`rounded-field border p-3 ${
        tone === 'error' ? 'border-error bg-error-container' : 'border-warning bg-surface'
      }`}
    >
      <VemtapText
        variant="caption"
        className={tone === 'error' ? 'text-error' : 'text-warning'}
      >
        {text}
      </VemtapText>
    </View>
  );
}

function ProductPreview({
  row,
  issueLabel: labelForIssue,
}: {
  row: PreparedProductImportRow;
  issueLabel: (issue: ProductImportIssueCode) => string;
}) {
  const productCopy = strings.productImport;
  return (
    <View className="gap-1 rounded-card bg-surface p-3">
      <View className="flex-row items-center justify-between gap-2">
        <VemtapText variant="caption" tone="tertiary">
          {`Row ${row.rowNumber}`}
        </VemtapText>
        {row.issues.length ? (
          <VemtapText variant="caption" className="text-error">
            {labelForIssue(row.issues[0])}
          </VemtapText>
        ) : null}
      </View>
      <VemtapText variant="labelSm" className="font-sans-semibold" numberOfLines={1}>
        {row.item.name || productCopy.namePlaceholder}
      </VemtapText>
      <VemtapText variant="caption" tone="tertiary">
        {[
          row.item.price !== undefined
            ? String(row.item.price)
            : productCopy.pricePlaceholder,
          row.item.category || productCopy.categoryPlaceholder,
        ].join(' · ')}
      </VemtapText>
    </View>
  );
}
