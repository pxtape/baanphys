import {fireEvent,render,screen,within,cleanup} from "@testing-library/react";
import {afterEach,expect,it} from "vitest";
import {RelativeMotionLab} from "./RelativeMotionLab";
import {VisualLab} from "./VisualLab";
import {sceneryOffset,roadGeometry} from "./RelativeMotionScene";

afterEach(cleanup);
it("updates coordinates from the time slider and resets to the edited initial state",()=>{
  render(<RelativeMotionLab/>);
  const a=within(screen.getByRole("group",{name:"Object A settings"}));
  const clock=screen.getByRole("slider",{name:"Simulation time"});
  fireEvent.change(clock,{target:{value:"4"}});
  expect(a.getByText("r = (4.00, 5.00) m")).toBeInTheDocument();
  const speed=a.getByRole("spinbutton",{name:"A speed"});
  fireEvent.change(speed,{target:{value:"10"}});fireEvent.blur(speed);
  expect(a.getByText("r = (-16.00, 5.00) m")).toBeInTheDocument();
  expect(a.getByText("v = (10.00, 0.00) m/s")).toBeInTheDocument();
  fireEvent.change(clock,{target:{value:"2"}});
  expect(a.getByText("r = (4.00, 5.00) m")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:/Reset$/}));
  expect(a.getByText("r = (-16.00, 5.00) m")).toBeInTheDocument();
});

it("switches into A smoothly without recentering the camera",()=>{
  render(<RelativeMotionLab/>);
  const a=within(screen.getByRole("group",{name:"Object A settings"}));
  const clock=screen.getByRole("slider",{name:"Simulation time"});
  fireEvent.change(screen.getByRole("combobox",{name:"Transition duration"}),{target:{value:"4"}});
  fireEvent.click(screen.getByRole("button",{name:/^A$/}));
  fireEvent.change(clock,{target:{value:"2"}});
  expect(a.getByText("v/C = (2.50, 0.00) m/s")).toBeInTheDocument();
  fireEvent.change(clock,{target:{value:"4"}});
  expect(a.getByText("v/C = (0.00, 0.00) m/s")).toBeInTheDocument();
  expect(a.getByText("r/C = (-6.00, 5.00) m")).toBeInTheDocument();
  expect(screen.queryByRole("combobox",{name:"Camera mode"})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Fit objects"}));
  expect(a.getByText("r/C = (-6.00, 5.00) m")).toBeInTheDocument();
  expect(a.getByText("v/C = (0.00, 0.00) m/s")).toBeInTheDocument();
});

it("renders frame-relative arrows, removes a zero arrow, and toggles each vector independently",()=>{
  render(<RelativeMotionLab/>);
  expect(screen.getByTestId("velocity-vector-A")).toBeInTheDocument();
  expect(screen.queryByTestId("velocity-vector-ground")).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole("combobox",{name:"Transition duration"}),{target:{value:"4"}});
  fireEvent.click(screen.getByRole("button",{name:/^A$/}));
  fireEvent.change(screen.getByRole("slider",{name:"Simulation time"}),{target:{value:"2"}});
  expect(screen.getByTestId("velocity-vector-A")).toBeInTheDocument();
  expect(screen.getByTestId("velocity-vector-ground")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("slider",{name:"Simulation time"}),{target:{value:"4"}});
  expect(screen.queryByTestId("velocity-vector-A")).not.toBeInTheDocument();
  expect(screen.getByTestId("velocity-vector-B")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("checkbox",{name:"Show B vector"}));
  expect(screen.queryByTestId("velocity-vector-B")).not.toBeInTheDocument();
  expect(screen.getByTestId("velocity-vector-ground")).toBeInTheDocument();
});

it("selects scenes, icons and a fluid-referenced velocity independently",()=>{
  render(<RelativeMotionLab/>);
  const a=within(screen.getByRole("group",{name:"Object A settings"}));
  fireEvent.change(screen.getByRole("combobox",{name:"Scene"}),{target:{value:"river"}});
  expect(screen.getByTestId("velocity-vector-medium")).toBeInTheDocument();
  fireEvent.change(a.getByRole("combobox",{name:"A velocity basis"}),{target:{value:"medium"}});
  expect(a.getByText("v = (7.00, 0.00) m/s")).toBeInTheDocument();
  const flow=screen.getByRole("spinbutton",{name:"Flow direction"});
  fireEvent.change(flow,{target:{value:"90"}});fireEvent.blur(flow);
  expect(a.getByText("v = (5.00, 2.00) m/s")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("slider",{name:"Simulation time"}),{target:{value:"2"}});
  expect(a.getByText("r = (-6.00, 9.00) m")).toBeInTheDocument();
  fireEvent.change(a.getByRole("combobox",{name:"A icon"}),{target:{value:"boat"}});
  expect(screen.getByTestId("object-icon-boat")).toBeInTheDocument();
  expect(a.getByText("r = (-6.00, 9.00) m")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("combobox",{name:"Scene"}),{target:{value:"sky"}});
  expect(a.getByText("v = (8.00, 0.00) m/s")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("combobox",{name:"Scene"}),{target:{value:"concrete"}});
  expect(a.getByText("v = (5.00, 0.00) m/s")).toBeInTheDocument();
  expect(screen.queryByTestId("velocity-vector-medium")).not.toBeInTheDocument();
});
it("translates scenery by camera displacement and advects the fluid texture",()=>{
  expect(sceneryOffset({x:3,y:4},{x:0,y:0},2,10,200,100)).toEqual({x:70,y:90});
  expect(sceneryOffset({x:3,y:4},{x:2,y:1},2,10,200,100)).toEqual({x:110,y:70});
});

it("loads an attached lesson preset, switches to teaching view and restores the preset",()=>{
  render(<VisualLab id="relative-motion-river"/>);
  const settings=()=>within(screen.getByRole("group",{name:"Object A settings"}));
  expect(screen.getByRole("combobox",{name:"Scenario"})).toHaveValue("relative-motion-river");
  expect(screen.getByRole("combobox",{name:"Scene"})).toHaveValue("river");
  expect(settings().getByText("v = (3.00, 4.00) m/s")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Teaching view"}));
  expect(screen.queryByRole("group",{name:"Object A settings"})).not.toBeInTheDocument();
  expect(screen.getByRole("button",{name:"Edit settings"})).toHaveAttribute("aria-pressed","true");
  fireEvent.click(screen.getByRole("button",{name:"Step forward 0.5 seconds"}));
  expect(screen.getByRole("slider",{name:"Simulation time"})).toHaveValue("0.5");
  fireEvent.click(screen.getByRole("button",{name:"Edit settings"}));
  const speed=settings().getByRole("spinbutton",{name:"A speed"});
  fireEvent.change(speed,{target:{value:"7"}});fireEvent.blur(speed);
  expect(settings().getByText("v = (3.00, 7.00) m/s")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Reload preset"}));
  expect(settings().getByText("v = (3.00, 4.00) m/s")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("combobox",{name:"Scenario"}),{target:{value:"relative-motion-opposite"}});
  expect(screen.getByRole("combobox",{name:"Scene"})).toHaveValue("road");
  expect(screen.getByText("|v B/A| = 9.00 m/s")).toBeInTheDocument();
});

it("switches to Water and Wind frames using a half-second default",()=>{
  render(<RelativeMotionLab initialPreset="relative-motion-river"/>);
  const duration=screen.getByRole("combobox",{name:"Transition duration"});
  expect(duration).toHaveValue("0.5");
  const clock=screen.getByRole("slider",{name:"Simulation time"});
  fireEvent.click(screen.getByRole("button",{name:"Water"}));
  fireEvent.change(clock,{target:{value:"0.25"}});
  expect(screen.getByText("v camera = (1.50, 0.00) m/s")).toBeInTheDocument();
  fireEvent.change(clock,{target:{value:"0.5"}});
  expect(screen.getByText("v camera = (3.00, 0.00) m/s")).toBeInTheDocument();
  expect(screen.queryByTestId("velocity-vector-medium")).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole("combobox",{name:"Scene"}),{target:{value:"sky"}});
  expect(screen.queryByRole("button",{name:"Water"})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Wind"}));
  fireEvent.change(clock,{target:{value:"0.5"}});
  expect(screen.getByText("v camera = (3.00, 0.00) m/s")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("combobox",{name:"Scene"}),{target:{value:"concrete"}});
  expect(screen.queryByRole("button",{name:"Wind"})).not.toBeInTheDocument();
});
it("pans and zooms independently of the physical frame, time and relative coordinates",()=>{
  render(<RelativeMotionLab/>);
  fireEvent.click(screen.getByRole("button",{name:/^A$/}));
  fireEvent.change(screen.getByRole("slider",{name:"Simulation time"}),{target:{value:"0.5"}});
  const group=within(screen.getByRole("group",{name:"Object A settings"}));
  const body=screen.getByLabelText("Object A",{selector:"g"});
  const start=body.getAttribute("transform");
  const position=group.getByText(/^r\/C =/).textContent;
  const diagram=screen.getByRole("img");
  fireEvent(diagram,new MouseEvent("pointerdown",{bubbles:true,clientX:10,clientY:20,button:0}));
  fireEvent(diagram,new MouseEvent("pointermove",{bubbles:true,clientX:60,clientY:50,button:0}));
  fireEvent(diagram,new MouseEvent("pointerup",{bubbles:true,clientX:60,clientY:50}));
  expect(body.getAttribute("transform")).not.toBe(start);
  const panned=body.getAttribute("transform");
  fireEvent.click(screen.getByRole("button",{name:"Zoom in"}));
  expect(body.getAttribute("transform")).not.toBe(panned);
  expect(group.getByText(/^r\/C =/).textContent).toBe(position);
  expect(group.getByText("v/C = (0.00, 0.00) m/s")).toBeInTheDocument();
  expect(screen.getByText("v camera = (5.00, 0.00) m/s")).toBeInTheDocument();
  expect(screen.getByRole("slider",{name:"Simulation time"})).toHaveValue("0.5");
  fireEvent.click(screen.getByRole("button",{name:"Reset view"}));
  expect(body.getAttribute("transform")).toBe(start);
  fireEvent.wheel(diagram,{deltaY:-100});
  expect(body.getAttribute("transform")).not.toBe(start);
  fireEvent.click(screen.getByRole("button",{name:"Reset view"}));
  function touch(type:string,id:number,x:number,y:number){
    const event=new MouseEvent(type,{bubbles:true,clientX:x,clientY:y,button:0});
    Object.defineProperty(event,"pointerId",{value:id});
    fireEvent(diagram,event);
  }
  touch("pointerdown",1,120,100);touch("pointerdown",2,220,100);
  touch("pointermove",2,280,100);
  touch("pointerup",2,280,100);touch("pointerup",1,120,100);
  expect(body.getAttribute("transform")).not.toBe(start);
  expect(screen.getByText("v camera = (5.00, 0.00) m/s")).toBeInTheDocument();
});

it("draws a single world-fixed road instead of repeating the road vertically",()=>{
  render(<RelativeMotionLab initialPreset="relative-motion-opposite"/>);
  expect(screen.getAllByTestId("road-surface")).toHaveLength(1);
  expect(screen.getByRole("img").querySelector("pattern")).toBeNull();
  expect(screen.getByTestId("road-centerline")).toBeInTheDocument();
  expect(screen.getByRole("combobox",{name:"Scenario"}).querySelector('option[value="relative-motion-train"]')).toBeNull();
  const phase=sceneryOffset({x:5,y:2},{x:0,y:0},0,5,640,340);
  const road=roadGeometry(phase,5);
  expect(road.center).toBe(180);
  expect(road.top).toBe(140);
  expect(road.height).toBe(80);
  expect(road.dash).toBe(20);
  expect(road.dashOffset).toBe(-15);
});
it("renders both trails through a frame transition and allows independent toggles",()=>{
  render(<RelativeMotionLab/>);
  const clock=screen.getByRole("slider",{name:"Simulation time"});
  fireEvent.change(clock,{target:{value:"1"}});
  fireEvent.click(screen.getByRole("button",{name:/^A$/}));
  fireEvent.change(clock,{target:{value:"2"}});
  const ground=screen.getByTestId("ground-path-B");
  expect(ground.querySelector("line")).toHaveAttribute("stroke-dasharray","6 5");
  const trace=screen.getByTestId("camera-path-B").querySelector("polyline")!;
  const points=trace.getAttribute("points")!.split(" ");
  expect(points.length).toBeGreaterThan(10);
  const end=points[points.length-1].split(",").map(Number);
  expect(Number(ground.querySelector("line")!.getAttribute("x2"))).toBeCloseTo(end[0]);
  expect(Number(ground.querySelector("line")!.getAttribute("y2"))).toBeCloseTo(end[1]);
  fireEvent.click(screen.getByRole("checkbox",{name:"Show ground path"}));
  expect(screen.queryByTestId("ground-path-B")).not.toBeInTheDocument();
  expect(screen.getByTestId("camera-path-B")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("checkbox",{name:"Show camera path"}));
  expect(screen.queryByTestId("camera-path-B")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Teaching view"}));
  fireEvent.click(screen.getByRole("checkbox",{name:"Show ground path"}));
  expect(screen.getByTestId("ground-path-A")).toBeInTheDocument();
});

it("pins a destination to ground coordinates and updates distance independently of the moving camera",()=>{
  render(<RelativeMotionLab/>);
  const checkbox=screen.getByRole("checkbox",{name:"Show destination"});
  expect(screen.queryByTestId("destination-flag")).not.toBeInTheDocument();
  fireEvent.click(checkbox);
  const x=screen.getByRole("spinbutton",{name:"Destination x"}),y=screen.getByRole("spinbutton",{name:"Destination y"});
  fireEvent.change(x,{target:{value:"10"}});fireEvent.blur(x);
  fireEvent.change(y,{target:{value:"5"}});fireEvent.blur(y);
  const readout=within(screen.getByLabelText("Destination from A"));
  expect(readout.getByText("26.00 m")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("checkbox",{name:"Show destination displacement"}));
  expect(screen.getByTestId("destination-guide-A")).toBeInTheDocument();
  const clock=screen.getByRole("slider",{name:"Simulation time"});
  fireEvent.change(clock,{target:{value:"2"}});
  expect(readout.getByText("16.00 m")).toBeInTheDocument();
  const flag=screen.getByTestId("destination-flag"),before=flag.getAttribute("transform");
  fireEvent.click(screen.getByRole("button",{name:/^A$/}));
  fireEvent.change(clock,{target:{value:"2.5"}});
  expect(flag.getAttribute("transform")).not.toBe(before);
  expect(readout.getByText("13.50 m")).toBeInTheDocument();
  expect(x).toHaveValue(10);expect(y).toHaveValue(5);
  fireEvent.click(screen.getByRole("button",{name:"Fit objects"}));
  expect(x).toHaveValue(10);expect(y).toHaveValue(5);
  expect(clock).toHaveValue("2.5");
  fireEvent.click(screen.getByRole("button",{name:"Teaching view"}));
  expect(flag).toBeInTheDocument();
  expect(screen.getByLabelText("Destination from A")).toBeInTheDocument();
  fireEvent.click(checkbox);
  expect(screen.queryByTestId("destination-flag")).not.toBeInTheDocument();
});

it("places and drags a flag without resetting the simulation",()=>{
  render(<RelativeMotionLab/>);
  const clock=screen.getByRole("slider",{name:"Simulation time"});
  fireEvent.change(clock,{target:{value:"2"}});
  fireEvent.click(screen.getByRole("checkbox",{name:"Show destination"}));
  fireEvent.click(screen.getByRole("button",{name:"Place on scene"}));
  const diagram=screen.getByRole("img");
  fireEvent(diagram,new MouseEvent("pointerdown",{bubbles:true,clientX:320,clientY:170,button:0}));
  const x=screen.getByRole("spinbutton",{name:"Destination x"}),y=screen.getByRole("spinbutton",{name:"Destination y"});
  expect(x).toHaveValue(0);expect(y).toHaveValue(0);
  const flag=screen.getByTestId("destination-flag");
  fireEvent(flag,new MouseEvent("pointerdown",{bubbles:true,clientX:320,clientY:170,button:0}));
  fireEvent(diagram,new MouseEvent("pointermove",{bubbles:true,clientX:371,clientY:170,button:0}));
  fireEvent(diagram,new MouseEvent("pointerup",{bubbles:true,clientX:371,clientY:170,button:0}));
  expect(x).toHaveValue(10.1);
  expect(clock).toHaveValue("2");
  expect(screen.getByText("v camera = (0.00, 0.00) m/s")).toBeInTheDocument();
});

function transformPoint(element:Element){
  const match=element.getAttribute("transform")!.match(/translate\(([^ ]+) ([^)]+)\)/)!;
  return {x:Number(match[1]),y:Number(match[2])};
}
function dragVelocity(id:"A"|"B",apparent:{x:number;y:number}){
  const handle=screen.getByTestId(`velocity-handle-${id}`);
  const start=transformPoint(handle),origin=transformPoint(screen.getByLabelText(`Object ${id}`,{selector:"g"}));
  const diagram=screen.getByRole("img");
  fireEvent(handle,new MouseEvent("pointerdown",{bubbles:true,clientX:start.x,clientY:start.y,button:0}));
  fireEvent(diagram,new MouseEvent("pointermove",{bubbles:true,clientX:origin.x+apparent.x*12,clientY:origin.y-apparent.y*12,button:0}));
  fireEvent(diagram,new MouseEvent("pointerup",{bubbles:true,clientX:origin.x+apparent.x*12,clientY:origin.y-apparent.y*12,button:0}));
}
it("drags an arrow tip to change speed and direction while retaining current positions",()=>{
  render(<RelativeMotionLab/>);
  const clock=screen.getByRole("slider",{name:"Simulation time"});
  fireEvent.change(clock,{target:{value:"2"}});
  const a=within(screen.getByRole("group",{name:"Object A settings"}));
  const b=within(screen.getByRole("group",{name:"Object B settings"}));
  const positionA=a.getByText(/^r =/).textContent,positionB=b.getByText(/^r =/).textContent;
  dragVelocity("A",{x:0,y:8});
  expect(a.getByRole("spinbutton",{name:"A speed"})).toHaveValue(8);
  expect(a.getByRole("spinbutton",{name:"A direction"})).toHaveValue(90);
  expect(a.getByText("v = (0.00, 8.00) m/s")).toBeInTheDocument();
  expect(a.getByText(/^r =/).textContent).toBe(positionA);
  expect(b.getByText(/^r =/).textContent).toBe(positionB);
  expect(clock).toHaveValue("0");
  dragVelocity("A",{x:0,y:0});
  expect(a.getByRole("spinbutton",{name:"A speed"})).toHaveValue(0);
  expect(screen.getByTestId("velocity-handle-A")).toBeInTheDocument();
  dragVelocity("A",{x:-4,y:0});
  expect(a.getByRole("spinbutton",{name:"A speed"})).toHaveValue(4);
  expect(a.getByRole("spinbutton",{name:"A direction"})).toHaveValue(180);
});
it("edits B in A's frame without changing the reference velocity",()=>{
  render(<RelativeMotionLab/>);
  fireEvent.click(screen.getByRole("button",{name:/^A$/}));
  fireEvent.change(screen.getByRole("slider",{name:"Simulation time"}),{target:{value:"0.5"}});
  expect(screen.queryByTestId("velocity-handle-A")).not.toBeInTheDocument();
  dragVelocity("B",{x:2,y:0});
  const b=within(screen.getByRole("group",{name:"Object B settings"}));
  expect(b.getByText("v = (7.00, 0.00) m/s")).toBeInTheDocument();
  expect(b.getByText("v/C = (2.00, 0.00) m/s")).toBeInTheDocument();
  expect(screen.getByText("v camera = (5.00, 0.00) m/s")).toBeInTheDocument();
  expect(screen.getByRole("button",{name:/^A$/})).toHaveAttribute("aria-pressed","true");
});
