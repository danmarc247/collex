// The empty receiver in the Wet Room. Millimetres, Z up, front faces -Y.
// A bent steel shell, two cut-through armatures and a vented shoulder rest.
module side(x) {
    translate([x,0,0]) rotate([90,0,90]) linear_extrude(44,center=true)
        difference() {
            polygon([[-545,150],[-502,222],[-442,510],[-480,565],[-448,742],
                [-375,795],[-65,822],[37,1170],[100,1190],[14,650],
                [-33,518],[64,150],[-52,150],[-145,462],[-350,462],[-420,150]]);
            polygon([[-401,590],[-389,703],[-340,745],[-106,763],[-126,622]]);
        }
}
for (s=[-1,1]) side(s*301);
module shell() {
    // Faceted bucket seat with a lip turned under and a tilted shoulder rest.
    rotate([90,0,90]) linear_extrude(551,center=true)
        polygon([[-511,536],[-499,599],[-442,629],[-151,590],[-82,632],
            [-1,1020],[56,1250],[109,1238],[54,988],[-23,600],
            [-120,526],[-426,557],[-475,513]]);
}
difference() {
    shell();
    for(x=[-156,-78,0,78,156])
        translate([x,30,1085]) rotate([-12,0,0]) cube([30,300,194],center=true);
}
