import {Router} from "express";
import {createOrg, getOrg, listOrgs} from "../controllers/orgController.ts";
import { addMember, changeRole, listMembers, removeMember } from "../controllers/memberController.ts";
import { createProject, listProjects } from "../controllers/projectController.ts";
import {requireAuth} from "../middleware/requireAuth.ts";
import {requireRole} from "../middleware/requireRole.ts";

const router = Router();

router.use(requireAuth);

router.post("/", createOrg);
router.get("/", listOrgs);
router.get("/:orgId", requireRole("member"), getOrg);
router.get("/:orgId/members", requireRole("member"), listMembers);
router.post("/:orgId/members", requireRole("admin"), addMember);
router.patch("/:orgId/members/:userId", requireRole("admin"), changeRole);
router.delete("/:orgId/members/:userId", requireRole("member"), removeMember);
router.get("/:orgId/projects", requireRole("member"), listProjects);
router.post("/:orgId/projects", requireRole("admin"), createProject);


export default router;
