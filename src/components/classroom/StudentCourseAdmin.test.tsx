import {render,screen,fireEvent,waitFor,cleanup} from "@testing-library/react";import {describe,it,expect,vi,afterEach} from "vitest";
import {StudentCourseAdmin} from "./StudentCourseAdmin";import {COURSES} from "@/lib/course-catalog";
const {revoke,rpc}=vi.hoisted(()=>({revoke:vi.fn(async()=>({})),rpc:vi.fn(async()=>({error:null}))}));
vi.mock("@/lib/classroom-browser",()=>({revokeClassroomEnrollment:revoke,enrollClassroomStudent:vi.fn(),advanceClassroomStudent:vi.fn(),classroomClient:()=>({rpc,from:()=>{const q:{[key:string]:unknown}={then:(resolve:(v:unknown)=>unknown)=>Promise.resolve({data:[],error:null}).then(resolve)};for(const k of ["select","eq","order","maybeSingle"])q[k]=()=>q;return q;}})}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
describe("closing student course access",()=>{it("requires the exact student ID and a second acknowledgement",async()=>{render(<StudentCourseAdmin student={{id:"u",username:"prem",displayName:"Prem",enrollments:[]}} course={COURSES[0]} enrollment={{studentId:"u",courseId:"pre-posn",unlockedLevel:3}} mocks={[]} onChanged={async()=>{}}/>);fireEvent.click(screen.getByRole("button",{name:"ปิดสิทธิ์เรียน Pre-POSN"}));const confirm=screen.getByRole("button",{name:"ยืนยันปิดสิทธิ์คอร์สนี้"});expect(confirm).toBeDisabled();fireEvent.change(screen.getByLabelText("พิมพ์ไอดีนักเรียนเพื่อยืนยัน"),{target:{value:"wrong"}});fireEvent.click(screen.getByLabelText("ตรวจชื่อและคอร์สถูกต้องแล้ว"));expect(confirm).toBeDisabled();expect(revoke).not.toHaveBeenCalled();fireEvent.change(screen.getByLabelText("พิมพ์ไอดีนักเรียนเพื่อยืนยัน"),{target:{value:"prem"}});expect(confirm).toBeEnabled();fireEvent.click(confirm);await waitFor(()=>expect(revoke).toHaveBeenCalledWith("u","pre-posn"));});});


it("unlocks Torque sequentially for the selected student before the next main level",async()=>{
 render(<StudentCourseAdmin student={{id:"torque-student",username:"student",displayName:"Student",enrollments:[]}} course={COURSES[2]} enrollment={{studentId:"torque-student",courseId:"camp-2",unlockedLevel:2,torqueUnlockedSteps:1}} mocks={[]} onChanged={async()=>{}}/>);
 expect(screen.getByRole("button",{name:"ปลดล็อก Level 22"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"ปลดล็อก Torque 2"}));
 await waitFor(()=>expect(rpc).toHaveBeenCalledWith("classroom_advance_torque",{p_user_id:"torque-student",p_expected_step:1}));
});
