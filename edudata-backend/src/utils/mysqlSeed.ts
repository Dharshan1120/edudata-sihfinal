import "dotenv/config";
import bcrypt from "bcryptjs";
import { sequelize, User, StudentProfile } from "../models";

async function seedMySQL() {
  try {
    await sequelize.authenticate();
    console.log("[mysqlSeed] Connected to MySQL");

    // Ensure schema is up to date (adds login_id, etc.)
    await sequelize.sync({ alter: true });
    console.log("[mysqlSeed] Synced schema (alter: true)");

    const mkPassword = async (plain: string) => bcrypt.hash(plain, 10);

    // Demo users matching frontend hints
    const demoUsers = [
      {
        login_id: "stud1",
        email: "stud1@demo.local",
        display_name: "Demo Student",
        role: "student",
        password: "student123",
      },
      {
        login_id: "APAR001",
        email: "teacher1@demo.local",
        display_name: "Demo Teacher",
        role: "teacher",
        password: "teacher123",
      },
      {
        login_id: "AISHE001",
        email: "inst1@demo.local",
        display_name: "Demo Institution",
        role: "institution",
        password: "institution123",
      },
      {
        login_id: "gov123",
        email: "gov@demo.local",
        display_name: "Demo Government User",
        role: "government",
        password: "gov123",
      },
      {
        login_id: "admin",
        email: "admin@edudata.local",
        display_name: "Admin",
        role: "admin",
        password: "admin123",
      },
    ];

    const created: any[] = [];

    for (const u of demoUsers) {
      const [user] = await (User as any).findOrCreate({
        where: { login_id: u.login_id },
        defaults: {
          login_id: u.login_id,
          email: u.email,
          display_name: u.display_name,
          role: u.role,
          password_hash: await mkPassword(u.password),
        },
      });
      created.push(user);
      console.log("[mysqlSeed] User ready:", u.login_id, "(id=", user.id, ")");
    }

    // Ensure the primary demo student has a StudentProfile row so
    // /api/students/me returns rich data for stud1.
    const demoStudent = created.find((u) => u.login_id === "stud1");
    if (demoStudent) {
      const [profile] = await (StudentProfile as any).findOrCreate({
        where: { user_id: demoStudent.id },
        defaults: {
          user_id: demoStudent.id,
          name: "Aarav Sharma",
          aadhaar_last4: "4567",
          year: 3,
          institution: "NIT Delhi",
          cgpa: 8.7,
          attendance: 92,
          projects: 3,
          placement_status: "Placed",
          company: "Microsoft",
          package_lpa: 28,
          other_fields: {
            scholarships: ["Digital India Scholarship"],
            internships: ["Tech Corp Internship"],
            eligibleSchemes: [
              {
                id: "scheme1",
                name: "Digital India Scholarship",
                type: "Merit-based",
                eligibilityCriteria: "CGPA > 7.5, Annual Income < 8 LPA",
                beneficiaries: 12500,
              },
            ],
          },
        },
      });
      console.log("[mysqlSeed] StudentProfile ready for stud1 (id=", profile.id, ")");
    }

    console.log("[mysqlSeed] Done.");
  } catch (err) {
    console.error("[mysqlSeed] ERROR", err);
  } finally {
    await sequelize.close();
    process.exit(0);
  }
}

seedMySQL();
