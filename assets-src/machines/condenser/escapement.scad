// One condenser escapement tooth. Local XY is the facade, +Z faces daylight.
// Cast shoe, raised enamel fin and split brass register. Radii in millimetres.
module shoe() {
  linear_extrude(65) polygon([[1780,-78],[1820,-108],[2160,-124],[2210,-74],[2210,95],[2180,119],[1850,94],[1780,48]]);
}
difference(){
 union(){
   shoe();
   translate([0,0,-94]) linear_extrude(98) polygon([[1810,-38],[1880,-75],[2165,-82],[2185,-28],[2115,52],[1840,29]]);
   translate([0,0,-128]) linear_extrude(40) polygon([[1885,-44],[2080,-54],[2040,-10],[1890,-12]]);
 }
 translate([2120,-15,-100]) cylinder(h=190,r=28,$fn=8);
}
