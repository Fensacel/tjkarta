/**
 * Demo data for the fleet operations prototype.
 *
 * Everything created here is a demonstration record stored in the operations
 * database - a completely separate store from the official TransJakarta GTFS
 * dataset. Re-running the script resets the operations data.
 */
import { PrismaClient } from "@prisma/client";
import { randomBytes, scrypt as scryptCallback } from "node:crypto";

const prisma = new PrismaClient();

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = randomBytes(16).toString("hex");
    scryptCallback(
      password.normalize("NFKC"),
      Buffer.from(salt, "hex"),
      SCRYPT.keylen,
      { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: 256 * SCRYPT.N * SCRYPT.r },
      (error, derived) => {
        if (error) reject(error);
        else
          resolve(
            `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt}$${derived.toString("hex")}`,
          );
      },
    );
  });
}

const JAKARTA = { lat: -6.2, lng: 106.8166 };
const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60_000);

async function reset() {
  // Order matters: children first.
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.incidentUpdate.deleteMany();
  await prisma.incident.deleteMany();
  await prisma.fuelChargingLog.deleteMany();
  await prisma.maintenanceRecord.deleteMany();
  await prisma.busStatusLog.deleteMany();
  await prisma.driverAssignment.deleteMany();
  await prisma.trip.deleteMany();
  await prisma.driver.deleteMany();
  await prisma.bus.deleteMany();
  await prisma.route.deleteMany();
  await prisma.user.deleteMany();
  await prisma.role.deleteMany();
}

async function seedRoles() {
  const roles = [
    { name: "PASSENGER", description: "Pengguna umum: rute, halte, tarif, gangguan layanan." },
    { name: "DRIVER", description: "Pengemudi: shift, status bus, laporan insiden." },
    { name: "ADMIN", description: "Administrator operasional: armada, pengemudi, insiden." },
  ];

  for (const role of roles) {
    await prisma.role.create({ data: role });
  }

  const map = new Map();
  for (const role of await prisma.role.findMany()) map.set(role.name, role.id);
  return map;
}

async function seedUsers(roles) {
  const admin = await prisma.user.create({
    data: {
      email: "admin@demo.tj",
      name: "Admin Operasional (Demo)",
      passwordHash: await hashPassword("DemoAdmin123"),
      phone: "+62 21 0000 0001",
      roleId: roles.get("ADMIN"),
    },
  });

  const supervisor = await prisma.user.create({
    data: {
      email: "supervisor@demo.tj",
      name: "Supervisor Operasional (Demo)",
      passwordHash: await hashPassword("DemoSuper123"),
      phone: "+62 21 0000 0002",
      roleId: roles.get("ADMIN"),
    },
  });

  await prisma.user.create({
    data: {
      email: "passenger@demo.tj",
      name: "Penumpang Contoh",
      passwordHash: await hashPassword("DemoPassenger123"),
      roleId: roles.get("PASSENGER"),
    },
  });

  const driverUsers = [
    { email: "driver@demo.tj", name: "Budi Santoso (Demo)", license: "DEMO-SIM-0001" },
    { email: "driver2@demo.tj", name: "Siti Nurhaliza (Demo)", license: "DEMO-SIM-0002" },
    { email: "driver3@demo.tj", name: "Agus Pratama (Demo)", license: "DEMO-SIM-0003" },
  ];

  const drivers = [];

  for (const entry of driverUsers) {
    const user = await prisma.user.create({
      data: {
        email: entry.email,
        name: entry.name,
        passwordHash: await hashPassword("DemoDriver123"),
        phone: "+62 812 0000 0000",
        roleId: roles.get("DRIVER"),
      },
    });

    drivers.push(
      await prisma.driver.create({
        data: {
          userId: user.id,
          licenseNumber: entry.license,
          phone: user.phone,
          hiredAt: minutesAgo(60 * 24 * 400),
        },
      }),
    );
  }

  return { admin, supervisor, drivers };
}

async function seedRoutes() {
  const routes = [
    { routeId: "1", shortName: "1", longName: "Koridor 1 · Blok M - Kota" },
    { routeId: "2", shortName: "2", longName: "Koridor 2 · Pulo Gadung - Harmoni" },
    { routeId: "6", shortName: "6", longName: "Koridor 6 · Ragunan - Dukuh Atas" },
    { routeId: "9", shortName: "9", longName: "Koridor 9 · Pinang Ranti - Pluit" },
  ];

  const created = [];
  for (const route of routes) {
    created.push(await prisma.route.create({ data: route }));
  }

  return created;
}

async function seedBuses() {
  const catalog = [
    { fleetNumber: "TJ-DEMO-001", plateNumber: "B 7001 DEMO", busType: "DIESEL", capacity: 85, status: "IN_SERVICE" },
    { fleetNumber: "TJ-DEMO-002", plateNumber: "B 7002 DEMO", busType: "DIESEL", capacity: 85, status: "REFUELING" },
    { fleetNumber: "TJ-DEMO-003", plateNumber: "B 7003 DEMO", busType: "ELECTRIC", capacity: 70, status: "CHARGING" },
    { fleetNumber: "TJ-DEMO-004", plateNumber: "B 7004 DEMO", busType: "HYBRID", capacity: 80, status: "MAINTENANCE" },
    { fleetNumber: "TJ-DEMO-005", plateNumber: "B 7005 DEMO", busType: "DIESEL", capacity: 85, status: "BREAKDOWN" },
    { fleetNumber: "TJ-DEMO-006", plateNumber: "B 7006 DEMO", busType: "ELECTRIC", capacity: 70, status: "OUT_OF_SERVICE" },
    { fleetNumber: "TJ-DEMO-007", plateNumber: "B 7007 DEMO", busType: "DIESEL", capacity: 85, status: "RESTING" },
    { fleetNumber: "TJ-DEMO-008", plateNumber: "B 7008 DEMO", busType: "HYBRID", capacity: 80, status: "IN_SERVICE" },
  ];

  const buses = [];

  for (const entry of catalog) {
    const hasGps = entry.status !== "OUT_OF_SERVICE";

    buses.push(
      await prisma.bus.create({
        data: {
          fleetNumber: entry.fleetNumber,
          plateNumber: entry.plateNumber,
          busType: entry.busType,
          capacity: entry.capacity,
          status: entry.status,
          isPublicStatus: true,
          isDemoRecord: true,
          statusUpdatedAt: minutesAgo(20),
          statusNote: `${entry.status} — catatan demonstrasi.`,
          lastLatitude: hasGps ? JAKARTA.lat + Math.random() * 0.08 : null,
          lastLongitude: hasGps ? JAKARTA.lng + Math.random() * 0.08 : null,
          lastLocationAt: hasGps ? minutesAgo(12) : null,
        },
      }),
    );
  }

  return buses;
}

async function seedAssignments(routes, buses, drivers) {
  const plan = [
    { driver: drivers[0], bus: buses[0], route: routes[0] },
    { driver: drivers[1], bus: buses[2], route: routes[2] },
    { driver: drivers[2], bus: buses[1], route: routes[1] },
  ];

  const assignments = [];

  for (const entry of plan) {
    await prisma.driver.update({
      where: { id: entry.driver.id },
      data: { currentBusId: entry.bus.id },
    });

    assignments.push(
      await prisma.driverAssignment.create({
        data: {
          driverId: entry.driver.id,
          busId: entry.bus.id,
          routeId: entry.route.id,
          active: true,
          shiftStatus: "ON_SHIFT",
          startedAt: minutesAgo(120),
        },
      }),
    );
  }

  // Bus 008 has no active driver to demonstrate an unassigned bus.
  return assignments;
}

async function seedTrips(routes) {
  for (const route of routes) {
    for (const direction of [0, 1]) {
      await prisma.trip.create({
        data: {
          routeId: route.id,
          tripId: `${route.routeId}-DEMO-${direction}`,
          headsign: direction === 0 ? "Arah akhir (demo)" : "Arah balik (demo)",
          direction,
        },
      });
    }
  }
}

async function seedFleetActivity(buses, drivers, routes, users) {
  const statuses = [
    { bus: buses[0], status: "IN_SERVICE", note: "Mulai layanan pagi.", facility: null },
    { bus: buses[1], status: "REFUELING", note: "Isi bahan bakar sebelum layanan berikutnya.", facility: "SPBU Demo Cempaka Putih" },
    { bus: buses[2], status: "CHARGING", note: "Pengisian daya di depo.", facility: "Depo Demo Pulo Gadung" },
    { bus: buses[4], status: "BREAKDOWN", note: "Kebocoran sistem pendingin terdeteksi.", facility: null },
  ];

  for (const entry of statuses) {
    await prisma.busStatusLog.create({
      data: {
        busId: entry.bus.id,
        driverId: drivers[0].id,
        authorUserId: drivers[0].userId,
        status: entry.status,
        note: entry.note,
        facilityName: entry.facility,
        latitude: JAKARTA.lat + Math.random() * 0.05,
        longitude: JAKARTA.lng + Math.random() * 0.05,
        estimatedCompletionAt: minutesAgo(-45),
        publicVisible: true,
        createdAt: minutesAgo(90),
      },
    });
  }

  await prisma.fuelChargingLog.create({
    data: {
      busId: buses[1].id,
      driverId: drivers[2].id,
      kind: "REFUELING",
      facilityName: "SPBU Demo Cempaka Putih",
      startedAt: minutesAgo(60),
      estimatedCompletionAt: minutesAgo(-30),
      litres: 120,
      notes: "Log demonstrasi.",
    },
  });

  await prisma.fuelChargingLog.create({
    data: {
      busId: buses[2].id,
      driverId: drivers[1].id,
      kind: "CHARGING",
      facilityName: "Depo Demo Pulo Gadung",
      startedAt: minutesAgo(45),
      estimatedCompletionAt: minutesAgo(-25),
      kwh: 210,
      notes: "Log demonstrasi.",
    },
  });

  await prisma.maintenanceRecord.create({
    data: {
      busId: buses[3].id,
      kind: "SCHEDULED",
      category: "ROUTINE_SERVICE",
      status: "PLANNED",
      condition: "MINOR_ISSUE",
      scheduledFor: minutesAgo(-60 * 24),
      odometerKm: 180000,
      notes: "Servis rutin berkala (demo).",
      createdById: users.admin.id,
    },
  });

  await prisma.maintenanceRecord.create({
    data: {
      busId: buses[4].id,
      kind: "UNSCHEDULED",
      category: "ENGINE",
      status: "IN_PROGRESS",
      condition: "MAJOR_ISSUE",
      startedAt: minutesAgo(80),
      odometerKm: 214500,
      notes: "Perbaikan sistem pendingin (demo).",
      createdById: users.admin.id,
    },
  });

  void routes;
}

async function seedIncidents(buses, routes, drivers, users) {
  const now = Date.now();
  const stamp = (offsetMinutes) => new Date(now - offsetMinutes * 60_000);

  const verified = await prisma.incident.create({
    data: {
      code: "INC-DEMO-0001",
      category: "TRAFFIC_ACCIDENT",
      severity: "HIGH",
      verifiedSeverity: "HIGH",
      status: "VERIFIED",
      description:
        "Kecelakaan lalu lintas di sekitar koridor (data demonstrasi). Perjalanan berpotensi mengalami keterlambatan.",
      occurredAt: stamp(90),
      latitude: JAKARTA.lat + 0.02,
      longitude: JAKARTA.lng + 0.03,
      busId: buses[0].id,
      routeId: routes[0].id,
      driverId: drivers[0].id,
      reportedById: drivers[0].userId,
      assignedSupervisorId: users.supervisor.id,
      publicVisible: true,
      estimatedDurationMinutes: 45,
      buses: { connect: [{ id: buses[0].id }] },
      routes: { connect: [{ id: routes[0].id }] },
    },
  });

  await prisma.incidentUpdate.createMany({
    data: [
      {
        incidentId: verified.id,
        authorId: drivers[0].userId,
        kind: "CREATED",
        note: "Laporan dibuat melalui portal pengemudi.",
        toStatus: "REPORTED",
      },
      {
        incidentId: verified.id,
        authorId: users.admin.id,
        kind: "VERIFICATION",
        note: "Diverifikasi melalui rekaman kamera dan laporan petugas di lapangan.",
        fromStatus: "REPORTED",
        toStatus: "VERIFIED",
        fromSeverity: "MEDIUM",
        toSeverity: "HIGH",
        internal: false,
      },
      {
        incidentId: verified.id,
        authorId: users.admin.id,
        kind: "ASSIGNMENT",
        note: "Ditugaskan ke supervisor operasional.",
        fromStatus: "VERIFIED",
        toStatus: "VERIFIED",
        internal: true,
      },
    ],
  });

  const reported = await prisma.incident.create({
    data: {
      code: "INC-DEMO-0002",
      category: "FLOOD",
      severity: "MEDIUM",
      status: "REPORTED",
      description:
        "Genangan air setinggi roda di jalur lambat (data demonstrasi). Menunggu verifikasi petugas.",
      occurredAt: stamp(35),
      latitude: JAKARTA.lat - 0.03,
      longitude: JAKARTA.lng + 0.01,
      busId: buses[1].id,
      routeId: routes[1].id,
      driverId: drivers[2].id,
      reportedById: drivers[2].userId,
      publicVisible: false,
      buses: { connect: [{ id: buses[1].id }] },
      routes: { connect: [{ id: routes[1].id }] },
    },
  });

  await prisma.incidentUpdate.create({
    data: {
      incidentId: reported.id,
      authorId: drivers[2].userId,
      kind: "CREATED",
      note: "Laporan dibuat melalui portal pengemudi.",
      toStatus: "REPORTED",
    },
  });

  const resolved = await prisma.incident.create({
    data: {
      code: "INC-DEMO-0003",
      category: "HEAVY_TRAFFIC",
      severity: "LOW",
      verifiedSeverity: "LOW",
      status: "RESOLVED",
      description: "Kemacetan berat akibat volume kendaraan (data demonstrasi).",
      occurredAt: stamp(60 * 8),
      routeId: routes[2].id,
      reportedById: users.admin.id,
      publicVisible: true,
      resolutionNote: "Kemacetan terurai, layanan kembali normal.",
      resolvedAt: stamp(60 * 6),
      routes: { connect: [{ id: routes[2].id }] },
    },
  });

  await prisma.incidentUpdate.createMany({
    data: [
      {
        incidentId: resolved.id,
        authorId: users.admin.id,
        kind: "CREATED",
        note: "Dilaporkan oleh petugas operasional.",
        toStatus: "REPORTED",
      },
      {
        incidentId: resolved.id,
        authorId: users.supervisor.id,
        kind: "STATUS_CHANGE",
        note: "Kemacetan terurai, layanan kembali normal.",
        fromStatus: "IN_PROGRESS",
        toStatus: "RESOLVED",
      },
    ],
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: users.admin.id,
        kind: "INCIDENT_REPORTED",
        title: "Laporan insiden baru: Banjir",
        body: `${reported.code} · Sedang — menunggu verifikasi.`,
        entityType: "Incident",
        entityId: reported.id,
      },
      {
        userId: users.supervisor.id,
        kind: "INCIDENT_ASSIGNED",
        title: `Insiden ${verified.code} ditugaskan kepada Anda`,
        body: "Kecelakaan lalu lintas pada koridor 1 (demo).",
        entityType: "Incident",
        entityId: verified.id,
      },
      {
        userId: drivers[0].userId,
        kind: "INCIDENT_VERIFIED",
        title: `Laporan ${verified.code} terverifikasi`,
        body: "Laporan insiden Anda telah diverifikasi oleh petugas operasional.",
        entityType: "Incident",
        entityId: verified.id,
      },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      {
        actorUserId: users.admin.id,
        actorRole: "ADMIN",
        action: "FLEET_DEMO_SEEDED",
        entityType: "Database",
        metadata: { note: "Data demonstrasi operasional dibuat oleh seed script." },
      },
      {
        actorUserId: users.admin.id,
        actorRole: "ADMIN",
        action: "INCIDENT_VERIFY",
        entityType: "Incident",
        entityId: verified.id,
        metadata: { toStatus: "VERIFIED", severity: "HIGH" },
      },
    ],
  });
}

async function main() {
  console.log("[seed] Mereset data operasional demonstrasi...");
  await reset();

  const roles = await seedRoles();
  const users = await seedUsers(roles);
  const routes = await seedRoutes();
  const buses = await seedBuses();

  await seedTrips(routes);
  await seedAssignments(routes, buses, users.drivers);
  await seedFleetActivity(buses, users.drivers, routes, users);
  await seedIncidents(buses, routes, users.drivers, users);

  console.log("[seed] Selesai.");
  console.log("[seed] Akun demo:");
  console.log("  admin@demo.tj       / DemoAdmin123     (ADMIN)");
  console.log("  supervisor@demo.tj  / DemoSuper123     (ADMIN)");
  console.log("  driver@demo.tj      / DemoDriver123    (DRIVER)");
  console.log("  passenger@demo.tj   / DemoPassenger123 (PASSENGER)");
  console.log(
    "[seed] Semua armada, pengemudi, dan insiden di atas adalah catatan DEMONSTRASI, bukan data resmi TransJakarta.",
  );
}

main()
  .catch((error) => {
    console.error("[seed] gagal:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });