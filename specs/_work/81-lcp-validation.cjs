const { createRequire } = require("node:module");
const fs = require("node:fs");
const { readFixtureConfig } = require(
	`${process.argv[2]}/apps/backend/ops/performance/runtime.ts`,
);
const { createPrismaClient } = require(
	process.argv[2] +
		"/apps/backend/src/infrastructure/persistence/prisma/client.ts",
);
(async () => {
	const root = process.argv[3],
		repo = process.argv[2];
	const { config } = await readFixtureConfig(`${root}/dataset`);
	const db = createPrismaClient(config.databaseUrl);
	try {
		const data = JSON.parse(
			fs.readFileSync(`${root}/dataset/dataset.json`, "utf8"),
		);
		const actor = data.actors.professionalUserIds[0];
		const audits = await db.auditEvent.groupBy({
			by: ["action"],
			where: { actorUserId: actor, action: { startsWith: "auth." } },
			_count: true,
		});
		const sessions = {
			total: await db.session.count({ where: { userId: actor } }),
			mfaVerified: await db.session.count({
				where: { userId: actor, mfaVerifiedAt: { not: null } },
			}),
		};
		const reqA = createRequire(`${repo}/apps/frontend/package.json`),
			reqB = createRequire(`${process.argv[4]}/package.json`);
		const path = require("node:path");
		const resolveEntry = (req, name) => {
			try {
				return { path: fs.realpathSync(req.resolve(name)), mode: "entry" };
			} catch (e) {
				if (e.code !== "ERR_PACKAGE_PATH_NOT_EXPORTED") throw e;
				const file = req.resolve
					.paths(name)
					.map((base) => path.join(base, name, "package.json"))
					.find(fs.existsSync);
				if (!file) throw Error("PACKAGE_MISSING");
				return {
					path: fs.realpathSync(file),
					mode: "package-manifest-css-only",
				};
			}
		};
		const deps = Object.keys(
			JSON.parse(fs.readFileSync(`${repo}/apps/frontend/package.json`, "utf8"))
				.dependencies,
		).map((name) =>
			(() => {
				const a = resolveEntry(reqA, name),
					b = resolveEntry(reqB, name);
				return { name, mode: a.mode, sameResolvedPackage: a.path === b.path };
			})(),
		);
		if (deps.some((d) => !d.sameResolvedPackage))
			throw Error("DEPENDENCY_RESOLUTION_DIFF");
		const version = await db.$queryRaw`SELECT version() AS version`;
		console.log(
			JSON.stringify({
				sessions,
				authAudit: audits,
				dependencies: deps,
				postgres: version[0].version,
			}),
		);
	} finally {
		await db.$disconnect();
	}
})().catch(() => {
	console.error("FIXTURE_VALIDATION_FAILED");
	process.exitCode = 1;
});
