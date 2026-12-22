import {fireEvent,render,screen,within,cleanup} from "@testing-library/react";
import {afterEach,expect,it} from "vitest";
import {RelativeMotionLab} from "./RelativeMotionLab";
import {VisualLab} from "./VisualLab";
import {sceneryOffset} from "./RelativeMotionScene";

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
