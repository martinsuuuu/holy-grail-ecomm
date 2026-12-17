export interface AddressData {
  country?: string; // set at registration; older addresses don't have it
  street: string;
  subdivision: string;
  regionCode: string;
  regionName: string;
  provinceCode: string;
  provinceName: string;
  cityCode: string;
  cityName: string;
  barangayCode: string;
  barangayName: string;
}

export const EMPTY_ADDRESS: AddressData = {
  street: '',
  subdivision: '',
  regionCode: '',
  regionName: '',
  provinceCode: '',
  provinceName: '',
  cityCode: '',
  cityName: '',
  barangayCode: '',
  barangayName: '',
};

export function formatAddress(data: AddressData): string {
  const parts = [
    data.street,
    data.subdivision,
    data.barangayName ? `Brgy. ${data.barangayName}` : '',
    data.cityName,
    data.provinceName,
    data.regionName,
    data.country,
  ].filter(Boolean);
  return parts.join(', ');
}

export function parseAddress(raw: string | null | undefined): AddressData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      // Tolerate partial addresses (e.g. no street) so they render as text, not raw JSON
      return { ...EMPTY_ADDRESS, ...parsed } as AddressData;
    }
  } catch {
    // not valid JSON — treat as plain text
  }
  return null;
}

/** Returns the formatted address string, or the raw string if not structured JSON. */
export function displayAddress(raw: string | null | undefined): string {
  if (!raw) return '';
  const data = parseAddress(raw);
  return data ? formatAddress(data) : raw;
}

/** An address is complete when the required structured fields are all filled. */
export function isAddressComplete(raw: string | null | undefined): boolean {
  const data = parseAddress(raw);
  if (!data) return false;
  // provinceCode is optional — some regions (e.g. NCR) have no provinces
  return !!(
    data.street.trim() &&
    data.regionCode &&
    data.cityCode &&
    data.barangayCode
  );
}
