import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import CountUp from "react-countup";
import axios from "axios";

export default function Profilemain() {
  const navigate = useNavigate();
  const [leaveCount, setLeaveCount] = useState(0);

  useEffect(() => {
    const fetchLeaveCount = async () => {
      try {
        const supplier_id = JSON.parse(localStorage.getItem("data123"));
        if (supplier_id?.id) {
          const response = await axios.post(
            `${process.env.REACT_APP_BASE_URL}getMySupplierLeaves`,
            {
              page: 1,
              limit: 10,
              search: "",
              supplier_id: supplier_id.id,
            }
          );
          if (response.data?.total !== undefined) {
            setLeaveCount(response.data.total);
          } else if (response.data?.data && Array.isArray(response.data.data)) {
            setLeaveCount(response.data.data.length);
          }
        }
      } catch (error) {
        console.error("Error fetching supplier leaves:", error);
      }
    };
    fetchLeaveCount();
  }, []);

  return (
    <div className="wpWrapper dash_wrap">
      <div className="container-fluid">
        <div className="row g-4">
          <div
            className="col-xl-3 col-lg-4 col-md-4 col-sm-6"
            onClick={() => {
              navigate("/supplier/Attendancemanagement");
            }}
          >
            <div className="cardDash">
              <div className="iconParent">
                <div className="cardContent">
                  <h4 className="hd_dash">Leave</h4>
                  <p className="para_dash">
                    <CountUp end={leaveCount} />
                  </p>
                </div>
                <div className="iconGrad">
                  <i className="fa fa-calendar"></i>
                </div>
              </div>
              <div className="cardBottom">
                <p>View More</p>
                <i className="fi fi-rr-angle-double-small-right"></i>
              </div>
            </div>
          </div>

          <div className="col-xl-3 col-lg-4 col-md-4 col-sm-6">
            <div className="cardDash">
              <div className="iconParent">
                <div className="cardContent">
                  <h4 className="hd_dash">Conversion</h4>
                  <p className="para_dash">
                    <CountUp end={0} />
                  </p>
                </div>
                <div className="iconGrad">
                  <i className="fa fa-line-chart"></i>
                </div>
              </div>
              <div className="cardBottom">
                <p>View More</p>
                <i className="fi fi-rr-angle-double-small-right"></i>
              </div>
            </div>
          </div>

          <div className="col-xl-3 col-lg-4 col-md-4 col-sm-6">
            <div className="cardDash">
              <div className="iconParent">
                <div className="cardContent">
                  <h4 className="hd_dash">FeedBack</h4>
                  <p className="para_dash">
                    <CountUp end={0} />
                  </p>
                </div>
                <div className="iconGrad">
                  <i className="fa fa-comments"></i>
                </div>
              </div>
              <div className="cardBottom">
                <p>View More</p>
                <i className="fi fi-rr-angle-double-small-right"></i>
              </div>
            </div>
          </div>

          <div className="col-xl-3 col-lg-4 col-md-4 col-sm-6">
            <div className="cardDash">
              <div className="iconParent">
                <div className="cardContent">
                  <h4 className="hd_dash">Rating</h4>
                  <p className="para_dash">
                    <CountUp end={0} />
                  </p>
                </div>
                <div className="iconGrad">
                  <i className="fa fa-star"></i>
                </div>
              </div>
              <div className="cardBottom">
                <p>View More</p>
                <i className="fi fi-rr-angle-double-small-right"></i>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}