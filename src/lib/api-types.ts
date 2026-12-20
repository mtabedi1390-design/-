export interface SelectionRecordDTO {
  value: string;
  itemCount: string;
  providerName: string;
  interfaceName: string;
  requestTimestamp: string;
  completedTimestamp: string;
  totalBytesReceived: number;
  bytesConsumed: number;
  bytesDiscarded: number;
  entropyBits: number;
  algorithm: string;
  rejectionCount: number;
  requestCount: number;
  genuineProviderOutput: boolean;
  auditPersisted: boolean;
}

export interface SelectErrorDTO {
  error: string;
}
