import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "@/components/Navbar";
import StatsCard from "@/components/StatsCard";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Shield,
  Award,
  TrendingUp,
  Users,
  Building2,
  DollarSign,
  Plus,
} from "lucide-react";
import {
  schemes as initialSchemes,
  institutions as mockInstitutions,
} from "@/data/mockData";
import { apiService } from "@/services/api";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { toast } from "sonner";

const GovernmentDashboard = () => {
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [aisheSearch, setAisheSearch] = useState("");
  const [schemeList, setSchemeList] = useState<any[]>([]);
  const [isAddSchemeDialogOpen, setIsAddSchemeDialogOpen] = useState(false);
  const [schemeForm, setSchemeForm] = useState<any>({
    name: "",
    type: "",
    budget: 0,
    beneficiaries: 0,
    eligibilityCriteria: "",
    status: "Active",
    launchDate: new Date().toISOString().slice(0, 10),
  });
  const [isAddInstitutionDialogOpen, setIsAddInstitutionDialogOpen] =
    useState(false);
  const [institutionForm, setInstitutionForm] = useState<any>({
    name: "",
    aisheCode: "",
    location: "",
    type: "",
    nirfRank: 0,
    establishedYear: new Date().getFullYear(),
    studentsCount: 0,
    teachersCount: 0,
    performanceScore: 0,
    complianceScore: 0,
    graduationRate: 0,
    placementRate: 0,
    email: "",
  });

  const saveSchemesToStorage = (list: any[]) => {
    try {
      localStorage.setItem("schemesData", JSON.stringify(list));
    } catch (err) {
      console.error("Failed to save schemes to localStorage", err);
    }
    setSchemeList(list);
  };

  useEffect(() => {
    const isAuth = localStorage.getItem("isAuthenticated");
    const role = localStorage.getItem("userRole");

    if (!isAuth || role !== "government") {
      navigate("/login");
      return;
    }

    // Load schemes from localStorage or fallback to mock data
    try {
      const storedSchemes = localStorage.getItem("schemesData");
      if (storedSchemes) {
        const parsed = JSON.parse(storedSchemes);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSchemeList(parsed);
        } else {
          setSchemeList(initialSchemes);
        }
      } else {
        setSchemeList(initialSchemes);
      }
    } catch (err) {
      console.error("Failed to load schemes from localStorage", err);
      setSchemeList(initialSchemes);
    }

    const loadInstitutionsFallback = () => {
      try {
        const storedInstitutions = localStorage.getItem("institutionsData");
        if (storedInstitutions) {
          const parsed = JSON.parse(storedInstitutions);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setInstitutions(parsed);
            return;
          }
        }
      } catch (err) {
        console.error("Failed to load institutions from localStorage", err);
      }
      setInstitutions(mockInstitutions);
    };

    (async () => {
      try {
        const res: any = await apiService.get("/institutions");
        const apiInstitutions = res?.institutions;
        if (Array.isArray(apiInstitutions) && apiInstitutions.length > 0) {
          setInstitutions(apiInstitutions);
        } else {
          loadInstitutionsFallback();
        }
      } catch (err) {
        console.error("Failed to load institutions", err);
        loadInstitutionsFallback();
      } finally {
        setIsAuthenticated(true);
      }
    })();
  }, [navigate]);

  if (!isAuthenticated) {
    return <div>Loading...</div>;
  }

  const handleLogout = () => {
    localStorage.removeItem("isAuthenticated");
    localStorage.removeItem("userRole");
    localStorage.removeItem("userId");
    navigate("/");
  };

  const handleOpenAddScheme = () => {
    setSchemeForm({
      name: "",
      type: "",
      budget: 0,
      beneficiaries: 0,
      eligibilityCriteria: "",
      status: "Active",
      launchDate: new Date().toISOString().slice(0, 10),
    });
    setIsAddSchemeDialogOpen(true);
  };

  const handleSaveScheme = async () => {
    if (!schemeForm.name || !schemeForm.type) {
      toast.error("Please fill in scheme name and type");
      return;
    }

    const newScheme = {
      id: `scheme${Date.now()}`,
      name: schemeForm.name,
      type: schemeForm.type,
      budget: Number(schemeForm.budget) || 0,
      beneficiaries: Number(schemeForm.beneficiaries) || 0,
      eligibilityCriteria: schemeForm.eligibilityCriteria || "",
      status: schemeForm.status || "Active",
      launchDate:
        schemeForm.launchDate || new Date().toISOString().slice(0, 10),
    };

    const updatedSchemes = [...schemeList, newScheme];
    saveSchemesToStorage(updatedSchemes);

    // Optional backend sync; ignore failures
    try {
      await apiService.post("/schemes", {
        title: schemeForm.name,
        description: schemeForm.eligibilityCriteria,
        eligibility: schemeForm.eligibilityCriteria,
      });
    } catch (err) {
      console.error("Failed to sync scheme with backend", err);
    }

    toast.success("Scheme added successfully");
    setIsAddSchemeDialogOpen(false);
  };

  const handleOpenAddInstitution = () => {
    setInstitutionForm({
      name: "",
      aisheCode: "",
      location: "",
      type: "",
      nirfRank: 0,
      establishedYear: new Date().getFullYear(),
      studentsCount: 0,
      teachersCount: 0,
      performanceScore: 0,
      complianceScore: 0,
      graduationRate: 0,
      placementRate: 0,
      email: "",
    });
    setIsAddInstitutionDialogOpen(true);
  };

  const handleSaveInstitution = async () => {
    if (
      !institutionForm.name ||
      !institutionForm.aisheCode ||
      !institutionForm.location ||
      !institutionForm.type
    ) {
      toast.error("Please fill in all required institution fields");
      return;
    }

    const localInstitution = {
      id: `inst${Date.now()}`,
      name: institutionForm.name,
      aisheCode: institutionForm.aisheCode,
      location: institutionForm.location,
      type: institutionForm.type,
      nirfRank: Number(institutionForm.nirfRank) || 0,
      establishedYear:
        Number(institutionForm.establishedYear) || new Date().getFullYear(),
      studentsCount: Number(institutionForm.studentsCount) || 0,
      teachersCount: Number(institutionForm.teachersCount) || 0,
      performanceScore: Number(institutionForm.performanceScore) || 0,
      complianceScore: Number(institutionForm.complianceScore) || 0,
      graduationRate: Number(institutionForm.graduationRate) || 0,
      placementRate: Number(institutionForm.placementRate) || 0,
      departments: [],
    };

    // Persist to localStorage so Admin/Institution dashboards can see it
    try {
      const stored = localStorage.getItem("institutionsData");
      const parsed = stored ? JSON.parse(stored) : [];
      const baseArray = Array.isArray(parsed) ? parsed : [];
      const updatedLocal = [...baseArray, localInstitution];
      localStorage.setItem("institutionsData", JSON.stringify(updatedLocal));
    } catch (err) {
      console.error("Failed to persist institution locally", err);
    }

    // Add to current table view
    const tableInstitution = {
      id: localInstitution.id,
      name: localInstitution.name,
      location: localInstitution.location,
      aishe_code: localInstitution.aisheCode,
      aisheCode: localInstitution.aisheCode,
      nirf_rank: localInstitution.nirfRank,
      nirfRank: localInstitution.nirfRank,
      students_count: localInstitution.studentsCount,
      studentsCount: localInstitution.studentsCount,
      performance_score: localInstitution.performanceScore,
      performanceScore: localInstitution.performanceScore,
      compliance_score: localInstitution.complianceScore,
      complianceScore: localInstitution.complianceScore,
      graduation_rate: localInstitution.graduationRate,
      graduationRate: localInstitution.graduationRate,
      placement_rate: localInstitution.placementRate,
      placementRate: localInstitution.placementRate,
    };

    setInstitutions((prev) => [...prev, tableInstitution]);

    // Sync with backend to create login credentials
    try {
      const payload: any = {
        name: institutionForm.name,
        aisheCode: institutionForm.aisheCode,
        location: institutionForm.location,
        type: institutionForm.type,
        nirfRank: Number(institutionForm.nirfRank) || undefined,
        establishedYear:
          Number(institutionForm.establishedYear) || undefined,
        performanceScore:
          Number(institutionForm.performanceScore) || undefined,
        complianceScore:
          Number(institutionForm.complianceScore) || undefined,
        graduationRate:
          Number(institutionForm.graduationRate) || undefined,
        placementRate:
          Number(institutionForm.placementRate) || undefined,
        email: institutionForm.email,
      };

      const res: any = await apiService.post("/institutions", payload);
      if (res?.credentials?.loginId && res?.credentials?.password) {
        toast.success(
          `Institution added. Login ID: ${res.credentials.loginId}, Password: ${res.credentials.password}`
        );
      } else {
        toast.success("Institution added successfully");
      }
    } catch (error: any) {
      console.error("Failed to sync institution with backend", error);
      const msg =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        "Institution saved locally, but backend sync failed";
      toast.error(msg);
    }

    setIsAddInstitutionDialogOpen(false);
  };

  const totalBudget = schemeList.reduce(
    (acc, s) => acc + (s.budget || 0),
    0
  );
  const totalBeneficiaries = schemeList.reduce(
    (acc, s) => acc + (s.beneficiaries || 0),
    0
  );

  const filteredInstitutions = institutions.filter((inst) =>
    aisheSearch.trim() === ""
      ? true
      : String(inst.aishe_code || inst.aisheCode || "")
          .toLowerCase()
          .includes(aisheSearch.toLowerCase())
  );

  // Scheme distribution by type
  const schemeTypeData = [
    {
      name: "Merit-based",
      value: schemeList.filter((s) => s.type === "Merit-based").length,
      color: "hsl(var(--primary))",
    },
    {
      name: "Need-based",
      value: schemeList.filter((s) => s.type === "Need-based").length,
      color: "hsl(var(--secondary))",
    },
    {
      name: "Skill Development",
      value: schemeList.filter((s) => s.type === "Skill Development").length,
      color: "hsl(var(--accent))",
    },
    {
      name: "Gender-based",
      value: schemeList.filter((s) => s.type === "Gender-based").length,
      color: "hsl(var(--destructive))",
    },
  ];

  // Institution performance comparison
  const instPerformanceData = filteredInstitutions.map((inst) => ({
    name: inst.name.split(" ")[0],
    performance: Number(inst.performance_score ?? inst.performanceScore ?? 0),
    placement: Number(inst.placement_rate ?? inst.placementRate ?? 0),
  }));

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted">
      <Navbar
        isAuthenticated={true}
        userRole="government"
        userName="Government Portal"
        onLogout={handleLogout}
      />

      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">Government Dashboard</h1>
            <p className="text-muted-foreground">
              Manage schemes, monitor institutional performance, and track impact.
            </p>
          </div>
          <Button
            className="bg-gradient-primary hover:opacity-90"
            onClick={handleOpenAddScheme}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add New Scheme
          </Button>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatsCard
            title="Total Schemes"
            value={schemeList.length}
            description="Active programs"
            icon={Award}
          />
          <StatsCard
            title="Total Budget"
            value={`₹${(totalBudget / 10000000).toFixed(0)}Cr`}
            description="Allocated funds"
            icon={DollarSign}
          />
          <StatsCard
            title="Beneficiaries"
            value={totalBeneficiaries.toLocaleString()}
            description="Students helped"
            icon={Users}
            trend="+15% this year"
            trendUp={true}
          />
          <StatsCard
            title="Institutions"
            value={institutions.length}
            description="Registered institutes"
            icon={Building2}
          />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-4 text-foreground flex items-center">
              <Award className="mr-2 h-5 w-5 text-primary" />
              Schemes by Type
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={schemeTypeData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={(entry) => `${entry.name}: ${entry.value}`}
                  outerRadius={100}
                  fill="hsl(var(--primary))"
                  dataKey="value"
                >
                  {schemeTypeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-4 text-foreground flex items-center">
              <TrendingUp className="mr-2 h-5 w-5 text-secondary" />
              Institution Performance Comparison
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={instPerformanceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" angle={-45} textAnchor="end" height={80} />
                <YAxis stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                  }}
                />
                <Legend />
                <Bar dataKey="performance" fill="hsl(var(--primary))" name="Performance Score" />
                <Bar dataKey="placement" fill="hsl(var(--accent))" name="Placement Rate" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        {/* Schemes Management */}
        <Card className="p-6 mb-8">
          <h3 className="text-lg font-semibold mb-4 text-foreground">Active Schemes</h3>
          <div className="space-y-4">
            {schemeList.map((scheme: any) => {
              const progress =
                scheme.beneficiaries && scheme.budget
                  ? (scheme.beneficiaries / (scheme.budget / 4000)) * 100
                  : 0;
              const budgetCr = scheme.budget ? scheme.budget / 10000000 : 0;
              const beneficiariesCount = Number(scheme.beneficiaries || 0);
              return (
                <div
                  key={scheme.id}
                  className="p-4 border border-border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-3">
                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-semibold text-foreground">{scheme.name}</h4>
                          <p className="text-sm text-muted-foreground mt-1">
                            {scheme.eligibilityCriteria}
                          </p>
                        </div>
                        <Badge className="bg-accent text-accent-foreground">{scheme.status}</Badge>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        <Badge variant="outline">{scheme.type}</Badge>
                        <Badge variant="outline">
                          Launched: {new Date(scheme.launchDate).toLocaleDateString()}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                    <div>
                      <p className="text-sm text-muted-foreground">Budget</p>
                      <p className="font-semibold text-foreground">
                        ₹{budgetCr.toFixed(1)}Cr
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Beneficiaries</p>
                      <p className="font-semibold text-accent">
                        {beneficiariesCount.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Utilization</p>
                      <p className="font-semibold text-primary">{progress.toFixed(0)}%</p>
                    </div>
                  </div>

                  <Progress value={progress} className="h-2" />
                </div>
              );
            })}
          </div>
        </Card>

        {/* Add Scheme Dialog */}
        <Dialog
          open={isAddSchemeDialogOpen}
          onOpenChange={setIsAddSchemeDialogOpen}
        >
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Add New Scheme</DialogTitle>
              <DialogDescription>
                Enter basic details for the government scheme. These values will
                immediately update the analytics and list below.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="scheme-name">Scheme Name *</Label>
                <Input
                  id="scheme-name"
                  value={schemeForm.name}
                  onChange={(e) =>
                    setSchemeForm({ ...schemeForm, name: e.target.value })
                  }
                  placeholder="Digital India Scholarship"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="scheme-type">Type *</Label>
                  <select
                    id="scheme-type"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={schemeForm.type}
                    onChange={(e) =>
                      setSchemeForm({ ...schemeForm, type: e.target.value })
                    }
                  >
                    <option value="">Select type</option>
                    <option value="Merit-based">Merit-based</option>
                    <option value="Need-based">Need-based</option>
                    <option value="Skill Development">Skill Development</option>
                    <option value="Gender-based">Gender-based</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="scheme-status">Status</Label>
                  <select
                    id="scheme-status"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={schemeForm.status}
                    onChange={(e) =>
                      setSchemeForm({ ...schemeForm, status: e.target.value })
                    }
                  >
                    <option value="Active">Active</option>
                    <option value="Closed">Closed</option>
                    <option value="Upcoming">Upcoming</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="scheme-budget">Budget (₹)</Label>
                  <Input
                    id="scheme-budget"
                    type="number"
                    min="0"
                    value={schemeForm.budget}
                    onChange={(e) =>
                      setSchemeForm({
                        ...schemeForm,
                        budget: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="scheme-beneficiaries">Beneficiaries</Label>
                  <Input
                    id="scheme-beneficiaries"
                    type="number"
                    min="0"
                    value={schemeForm.beneficiaries}
                    onChange={(e) =>
                      setSchemeForm({
                        ...schemeForm,
                        beneficiaries: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="scheme-launch">Launch Date</Label>
                  <Input
                    id="scheme-launch"
                    type="date"
                    value={schemeForm.launchDate}
                    onChange={(e) =>
                      setSchemeForm({
                        ...schemeForm,
                        launchDate: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="scheme-eligibility">Eligibility</Label>
                  <Input
                    id="scheme-eligibility"
                    value={schemeForm.eligibilityCriteria}
                    onChange={(e) =>
                      setSchemeForm({
                        ...schemeForm,
                        eligibilityCriteria: e.target.value,
                      })
                    }
                    placeholder="CGPA > 7.5, Income < 8 LPA"
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsAddSchemeDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button onClick={handleSaveScheme} className="bg-gradient-primary">
                Save Scheme
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Institution Monitoring */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-foreground">
              Institution Performance Monitor
            </h3>
            <div className="flex items-center gap-2">
              <input
                className="flex h-9 w-48 rounded-md border border-input bg-background px-3 py-1 text-sm"
                placeholder="Search by AISHE ID"
                value={aisheSearch}
                onChange={(e) => setAisheSearch(e.target.value)}
              />
              <Button
                size="sm"
                className="bg-gradient-primary hover:opacity-90"
                onClick={handleOpenAddInstitution}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Institution
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left p-3 text-muted-foreground font-medium">Institution</th>
                  <th className="text-left p-3 text-muted-foreground font-medium">NIRF Rank</th>
                  <th className="text-left p-3 text-muted-foreground font-medium">Students</th>
                  <th className="text-left p-3 text-muted-foreground font-medium">Performance</th>
                  <th className="text-left p-3 text-muted-foreground font-medium">Compliance</th>
                  <th className="text-left p-3 text-muted-foreground font-medium">Placement</th>
                </tr>
              </thead>
              <tbody>
                {filteredInstitutions.map((inst) => (
                  <tr key={inst.id} className="border-b border-border hover:bg-muted/50">
                    <td className="p-3">
                      <div>
                        <p className="font-medium text-foreground">{inst.name}</p>
                        <p className="text-xs text-muted-foreground">{inst.location}</p>
                      </div>
                    </td>
                    <td className="p-3">
                      <Badge className="bg-primary text-primary-foreground">#{inst.nirf_rank ?? inst.nirfRank}</Badge>
                    </td>
                    <td className="p-3 text-foreground">{Number(inst.students_count ?? inst.studentsCount ?? 0).toLocaleString()}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <Progress value={Number(inst.performance_score ?? inst.performanceScore ?? 0)} className="h-2 w-16" />
                        <span className="text-sm font-medium text-foreground">
                          {Number(inst.performance_score ?? inst.performanceScore ?? 0)}%
                        </span>
                      </div>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <Progress value={Number(inst.compliance_score ?? inst.complianceScore ?? 0)} className="h-2 w-16" />
                        <span className="text-sm font-medium text-foreground">
                          {Number(inst.compliance_score ?? inst.complianceScore ?? 0)}%
                        </span>
                      </div>
                    </td>
                    <td className="p-3">
                      <span className="font-medium text-accent">{Number(inst.placement_rate ?? inst.placementRate ?? 0)}%</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Add Institution Dialog */}
        <Dialog
          open={isAddInstitutionDialogOpen}
          onOpenChange={setIsAddInstitutionDialogOpen}
        >
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Institution</DialogTitle>
              <DialogDescription>
                Fill in the institution information. All fields marked with * are
                required. Login credentials will be generated using the AISHE
                code.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="inst-name">Name *</Label>
                  <Input
                    id="inst-name"
                    value={institutionForm.name}
                    onChange={(e) =>
                      setInstitutionForm({
                        ...institutionForm,
                        name: e.target.value,
                      })
                    }
                    placeholder="Institution name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inst-aishe">AISHE Code *</Label>
                  <Input
                    id="inst-aishe"
                    value={institutionForm.aisheCode}
                    onChange={(e) =>
                      setInstitutionForm({
                        ...institutionForm,
                        aisheCode: e.target.value,
                      })
                    }
                    placeholder="AISHE001"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="inst-location">Location *</Label>
                  <Input
                    id="inst-location"
                    value={institutionForm.location}
                    onChange={(e) =>
                      setInstitutionForm({
                        ...institutionForm,
                        location: e.target.value,
                      })
                    }
                    placeholder="City, State"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inst-type">Type *</Label>
                  <select
                    id="inst-type"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={institutionForm.type}
                    onChange={(e) =>
                      setInstitutionForm({
                        ...institutionForm,
                        type: e.target.value,
                      })
                    }
                  >
                    <option value="">Select type</option>
                    <option value="Government">Government</option>
                    <option value="Private">Private</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="inst-nirf">NIRF Rank</Label>
                  <Input
                    id="inst-nirf"
                    type="number"
                    min="1"
                    value={institutionForm.nirfRank}
                    onChange={(e) =>
                      setInstitutionForm({
                        ...institutionForm,
                        nirfRank: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inst-year">Established Year</Label>
                  <Input
                    id="inst-year"
                    type="number"
                    min="1800"
                    max={new Date().getFullYear()}
                    value={institutionForm.establishedYear}
                    onChange={(e) =>
                      setInstitutionForm({
                        ...institutionForm,
                        establishedYear:
                          Number(e.target.value) || new Date().getFullYear(),
                      })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="inst-students">Students Count</Label>
                  <Input
                    id="inst-students"
                    type="number"
                    min="0"
                    value={institutionForm.studentsCount}
                    onChange={(e) =>
                      setInstitutionForm({
                        ...institutionForm,
                        studentsCount: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inst-teachers">Teachers Count</Label>
                  <Input
                    id="inst-teachers"
                    type="number"
                    min="0"
                    value={institutionForm.teachersCount}
                    onChange={(e) =>
                      setInstitutionForm({
                        ...institutionForm,
                        teachersCount: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="inst-performance">Performance Score (%)</Label>
                  <Input
                    id="inst-performance"
                    type="number"
                    min="0"
                    max="100"
                    value={institutionForm.performanceScore}
                    onChange={(e) =>
                      setInstitutionForm({
                        ...institutionForm,
                        performanceScore: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inst-compliance">Compliance Score (%)</Label>
                  <Input
                    id="inst-compliance"
                    type="number"
                    min="0"
                    max="100"
                    value={institutionForm.complianceScore}
                    onChange={(e) =>
                      setInstitutionForm({
                        ...institutionForm,
                        complianceScore: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="inst-grad-rate">Graduation Rate (%)</Label>
                  <Input
                    id="inst-grad-rate"
                    type="number"
                    min="0"
                    max="100"
                    value={institutionForm.graduationRate}
                    onChange={(e) =>
                      setInstitutionForm({
                        ...institutionForm,
                        graduationRate: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inst-placement-rate">Placement Rate (%)</Label>
                  <Input
                    id="inst-placement-rate"
                    type="number"
                    min="0"
                    max="100"
                    value={institutionForm.placementRate}
                    onChange={(e) =>
                      setInstitutionForm({
                        ...institutionForm,
                        placementRate: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="inst-email">Institution Email</Label>
                <Input
                  id="inst-email"
                  type="email"
                  value={institutionForm.email}
                  onChange={(e) =>
                    setInstitutionForm({
                      ...institutionForm,
                      email: e.target.value,
                    })
                  }
                  placeholder="contact@college.edu"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsAddInstitutionDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveInstitution}
                className="bg-gradient-primary"
              >
                Save Institution
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default GovernmentDashboard;
