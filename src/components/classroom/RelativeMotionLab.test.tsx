import {fireEvent,render,screen,within,cleanup} from "@testing-library/react";
import {afterEach,expect,it} from "vitest";
import {RelativeMotionLab} from "./RelativeMotionLab";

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
  fireEvent.click(screen.getByRole("button",{name:/Reset/}));
  expect(a.getByText("r = (-16.00, 5.00) m")).toBeInTheDocument();
});

it("switches into A smoothly and centers the selected object in center mode",()=>{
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
  fireEvent.change(screen.getByRole("combobox",{name:"Camera mode"}),{target:{value:"center"}});
  fireEvent.click(screen.getByRole("button",{name:/^A$/}));
  fireEvent.change(clock,{target:{value:"8"}});
  expect(a.getByText("r/C = (0.00, 0.00) m")).toBeInTheDocument();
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
