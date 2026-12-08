export {
  getTimeline,
  getCompiledDatasource,
  getRows,
  RowDataType,
  RowDataCollection,
  getDatasetByKey,
  getDatasetByIndex,
} from './sources'
export {
  getDataPoint,
  getDatapoints,
  getSetting,
  getSettings,
  getString,
  getStrings,
  getDataSource,
  getDataSourceContent,
} from './payload'
export { sanitizeName, sanitizeNumber, replaceContentTags } from './sanitize'
export {
  findPageByIdOrSlug,
  getCurrentPageServer,
  getPageTitleServer,
  setPageTitle,
} from './content'
export { darkenHexColor } from './colors'
export {
  axisMinimum,
  axisFormatter,
  getSplitSeries,
  getTimelineFromSeries,
  categorizeSeriesData,
} from './charts'
export { getTrendlineSeries } from './trendline'
export { parseTooltipParams } from './tooltip'
export { convertToUnixTimestamp } from './convert'
export { numberFormat } from './format'
export { getGlobalString, getSiteId } from './translation'
export { isAuthenticated } from './auth'
export { default as remarkAnimate } from './markdown/remarkAnimate'
export {
  readLocalStorage,
  readLocalStorageWithMeta,
  writeLocalStorage,
  removeLocalStorage,
  getAppVersion,
  type LocalStorageMeta,
} from './localstorage'

// Still used inside the library, but no dashboard imports them: the public
// exports go away in 2.0.
import {
  getValue as getValueInternal,
  getValues as getValuesInternal,
} from './payload'
import { getTileTitle as getTileTitleInternal } from './content'
import { getFullTimeline as getFullTimelineInternal } from './charts'
import { calculateTrendline as calculateTrendlineInternal } from './trendline'
import { castValue as castValueInternal } from './convert'

/** @deprecated Unused by the dashboards, removed in 2.0. */
export const getValue = getValueInternal
/** @deprecated Unused by the dashboards, removed in 2.0. */
export const getValues = getValuesInternal
/** @deprecated Unused by the dashboards, removed in 2.0. */
export const getTileTitle = getTileTitleInternal
/** @deprecated Unused by the dashboards, removed in 2.0. */
export const getFullTimeline = getFullTimelineInternal
/** @deprecated Unused by the dashboards, removed in 2.0. */
export const calculateTrendline = calculateTrendlineInternal
/** @deprecated Unused by the dashboards, removed in 2.0. */
export const castValue = castValueInternal
