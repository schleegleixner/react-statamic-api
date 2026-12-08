export { getTimeline, getCompiledDatasource, getRows, RowDataType, RowDataCollection, getDatasetByKey, getDatasetByIndex, } from './sources';
export { getDataPoint, getDatapoints, getSetting, getSettings, getString, getStrings, getDataSource, getDataSourceContent, } from './payload';
export { sanitizeName, sanitizeNumber, replaceContentTags } from './sanitize';
export { findPageByIdOrSlug, getCurrentPageServer, getPageTitleServer, setPageTitle, } from './content';
export { darkenHexColor } from './colors';
export { axisMinimum, axisFormatter, getSplitSeries, getTimelineFromSeries, categorizeSeriesData, } from './charts';
export { getTrendlineSeries } from './trendline';
export { parseTooltipParams } from './tooltip';
export { convertToUnixTimestamp } from './convert';
export { numberFormat } from './format';
export { getGlobalString, getSiteId } from './translation';
export { isAuthenticated } from './auth';
export { default as remarkAnimate } from './markdown/remarkAnimate';
export { readLocalStorage, readLocalStorageWithMeta, writeLocalStorage, removeLocalStorage, getAppVersion, type LocalStorageMeta, } from './localstorage';
import { getValue as getValueInternal, getValues as getValuesInternal } from './payload';
import { getTileTitle as getTileTitleInternal } from './content';
import { castValue as castValueInternal } from './convert';
/** @deprecated Unused by the dashboards, removed in 2.0. */
export declare const getValue: typeof getValueInternal;
/** @deprecated Unused by the dashboards, removed in 2.0. */
export declare const getValues: typeof getValuesInternal;
/** @deprecated Unused by the dashboards, removed in 2.0. */
export declare const getTileTitle: typeof getTileTitleInternal;
/** @deprecated Unused by the dashboards, removed in 2.0. */
export declare const getFullTimeline: (startYear: number, endYear: number) => number[];
/** @deprecated Unused by the dashboards, removed in 2.0. */
export declare const calculateTrendline: (data: [string, number][], timeline?: number[]) => [number, number][];
/** @deprecated Unused by the dashboards, removed in 2.0. */
export declare const castValue: typeof castValueInternal;
