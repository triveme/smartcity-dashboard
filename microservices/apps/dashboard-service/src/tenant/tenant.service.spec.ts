import { DbType } from '@app/postgres-db';
import { dashboards } from '@app/postgres-db/schemas';
import { dashboardsToTenants } from '@app/postgres-db/schemas/dashboard-to-tenant.schema';
import { groupingElements } from '@app/postgres-db/schemas/dashboard.grouping-element.schema';
import { Tenant } from '@app/postgres-db/schemas/tenant.schema';
import { TenantRepo } from './tenant.repo';
import { TenantService } from './tenant.service';

describe('TenantService creation', () => {
  const tenant: Tenant = { id: 'tenant-1', abbreviation: 'new-tenant' };

  const createService = () => {
    const transaction = {} as DbType;
    const db = {
      transaction: jest.fn((callback: (tx: DbType) => Promise<Tenant>) =>
        callback(transaction),
      ),
    };
    const tenantRepo = {
      create: jest.fn().mockResolvedValue(tenant),
      createDefaultDashboard: jest.fn().mockResolvedValue(undefined),
    };
    const corporateInfoService = {
      create: jest.fn().mockResolvedValue({ id: 'corporate-info-1' }),
    };
    const generalSettingsRepo = {
      create: jest.fn().mockResolvedValue({ id: 'general-settings-1' }),
    };
    const service = new TenantService(
      db as never,
      tenantRepo as never,
      corporateInfoService as never,
      {} as never,
      generalSettingsRepo as never,
    );

    return {
      service,
      transaction,
      db,
      tenantRepo,
      corporateInfoService,
      generalSettingsRepo,
    };
  };

  it('creates the tenant, themes, settings and start page in one transaction', async () => {
    const {
      service,
      transaction,
      db,
      tenantRepo,
      corporateInfoService,
      generalSettingsRepo,
    } = createService();
    const row = { abbreviation: tenant.abbreviation };

    await expect(service.create(row)).resolves.toEqual(tenant);

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(tenantRepo.create).toHaveBeenCalledWith(row, transaction);
    expect(corporateInfoService.create).toHaveBeenNthCalledWith(
      1,
      { tenantId: tenant.abbreviation, titleBar: 'Light' },
      transaction,
    );
    expect(corporateInfoService.create).toHaveBeenNthCalledWith(
      2,
      { tenantId: tenant.abbreviation, titleBar: 'Dark' },
      transaction,
    );
    expect(generalSettingsRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ tenant: tenant.abbreviation }),
      transaction,
    );
    expect(tenantRepo.createDefaultDashboard).toHaveBeenCalledWith(
      tenant,
      transaction,
    );
  });

  it('does not complete the transaction when start page creation fails', async () => {
    const { service, tenantRepo } = createService();
    const error = new Error('Menu insertion failed');
    tenantRepo.createDefaultDashboard.mockRejectedValue(error);

    await expect(
      service.create({ abbreviation: tenant.abbreviation }),
    ).rejects.toBe(error);
  });

  it('does not create a start page when tenant creation fails', async () => {
    const { service, tenantRepo } = createService();
    tenantRepo.create.mockResolvedValue(null);

    await expect(
      service.create({ abbreviation: tenant.abbreviation }),
    ).rejects.toMatchObject({ status: 400 });

    expect(tenantRepo.createDefaultDashboard).not.toHaveBeenCalled();
  });
});

describe('TenantRepo default dashboard', () => {
  it('creates a public page and a tenant-scoped menu entry using the transaction', async () => {
    const tenant: Tenant = { id: 'tenant-1', abbreviation: 'new-tenant' };
    const dashboard = {
      id: 'dashboard-1',
      name: 'Startseite',
      url: 'startseite',
    };
    const returning = jest.fn().mockResolvedValue([dashboard]);
    const values = jest.fn().mockReturnValue({ returning });
    const transaction = { insert: jest.fn().mockReturnValue({ values }) };
    const db = { insert: jest.fn() };
    const repo = new TenantRepo(db as never);

    await repo.createDefaultDashboard(tenant, transaction as never);

    expect(transaction.insert.mock.calls).toEqual([
      [dashboards],
      [dashboardsToTenants],
      [groupingElements],
    ]);
    expect(values).toHaveBeenNthCalledWith(1, {
      name: 'Startseite',
      url: 'startseite',
      type: 'Allgemein',
      visibility: 'public',
      readRoles: [],
      writeRoles: [],
      allowShare: false,
      allowDataExport: false,
    });
    expect(values).toHaveBeenNthCalledWith(2, {
      dashboardId: dashboard.id,
      tenantId: tenant.id,
    });
    expect(values).toHaveBeenNthCalledWith(3, {
      name: dashboard.name,
      url: dashboard.url,
      isDashboard: true,
      position: 0,
      gradient: false,
      tenantAbbreviation: tenant.abbreviation,
    });
    expect(returning).toHaveBeenCalledTimes(1);
    expect(db.insert).not.toHaveBeenCalled();
  });
});
