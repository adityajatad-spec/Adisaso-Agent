export interface Tenant {
  id: string;
  name: string;
  subdomain: string;
  industryType?: string;
  isActive: boolean;
  configuration: Record<string, unknown>;
  createdAt: string;
}
